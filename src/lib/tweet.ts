import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { storeImage } from "./link-card-build";

export interface TweetPart {
  text: string;
  href?: string;
}

export interface TweetData {
  url: string;
  name: string;
  screenName: string;
  createdAt: string;
  parts: TweetPart[];
  /** Local import path of the author's profile image, when it could be stored. */
  avatar?: string;
}

const TWEET_URL =
  /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]+\/status\/(\d+)/;

export function tweetId(url: string): string | undefined {
  return TWEET_URL.exec(url)?.[1];
}

export function findBlogTweetIds(
  directory = join(process.cwd(), "src/content/blog"),
): string[] {
  const ids = new Set<string>();
  for (const file of globSync("**/*.md", { cwd: directory })) {
    const content = readFileSync(join(directory, file), "utf-8");
    for (const match of content.matchAll(/@\[tweet\]\(([^)\s]+)\)/g)) {
      const id = tweetId(match[1]);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

interface Entity {
  indices: [number, number];
  href: string;
  text: string;
}

interface SyndicationTweet {
  id_str: string;
  text: string;
  created_at: string;
  display_text_range: [number, number];
  user: {
    name: string;
    screen_name: string;
    profile_image_url_https?: string;
  };
  entities?: {
    urls?: {
      indices: [number, number];
      expanded_url: string;
      display_url: string;
    }[];
    hashtags?: { indices: [number, number]; text: string }[];
    user_mentions?: { indices: [number, number]; screen_name: string }[];
  };
}

export function parseTweet(raw: SyndicationTweet): TweetData {
  const entities: Entity[] = [
    ...(raw.entities?.urls ?? []).map((u) => ({
      indices: u.indices,
      href: u.expanded_url,
      text: u.display_url,
    })),
    ...(raw.entities?.hashtags ?? []).map((h) => ({
      indices: h.indices,
      href: `https://x.com/hashtag/${encodeURIComponent(h.text)}`,
      text: `#${h.text}`,
    })),
    ...(raw.entities?.user_mentions ?? []).map((m) => ({
      indices: m.indices,
      href: `https://x.com/${m.screen_name}`,
      text: `@${m.screen_name}`,
    })),
  ].toSorted((a, b) => a.indices[0] - b.indices[0]);

  // Twitter indices count code points, not UTF-16 units.
  const chars = Array.from(raw.text);
  const [start, end] = raw.display_text_range;
  const parts: TweetPart[] = [];
  let cursor = start;
  for (const entity of entities) {
    const [from, to] = entity.indices;
    if (from < cursor || to > end) continue;
    if (from > cursor) parts.push({ text: chars.slice(cursor, from).join("") });
    parts.push({ text: entity.text, href: entity.href });
    cursor = to;
  }
  if (cursor < end) parts.push({ text: chars.slice(cursor, end).join("") });

  for (const part of parts)
    if (!part.href)
      part.text = part.text
        .replaceAll("&amp;", "&")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">");

  return {
    url: `https://x.com/${raw.user.screen_name}/status/${raw.id_str}`,
    name: raw.user.name,
    screenName: raw.user.screen_name,
    createdAt: raw.created_at,
    parts,
  };
}

function syndicationToken(id: string): string {
  return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");
}

async function storeAvatar(raw: SyndicationTweet): Promise<string> {
  const url = raw.user.profile_image_url_https;
  if (!url) return "";
  try {
    // `_normal` is 48px. `_bigger` (73px) stays sharp at 2x the 36px display size.
    return await storeImage(url.replace(/_normal(\.\w+)$/, "_bigger$1"));
  } catch {
    return "";
  }
}

export async function prepareTweets(
  ids: string[],
): Promise<Record<string, TweetData>> {
  const entries = await Promise.all(
    ids.map(async (id): Promise<[string, TweetData] | undefined> => {
      try {
        const response = await fetch(
          `https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=${syndicationToken(id)}`,
          { signal: AbortSignal.timeout(5_000) },
        );
        if (!response.ok) throw new Error(`Tweet ${id}: ${response.status}`);
        const raw: SyndicationTweet = await response.json();
        return [id, { ...parseTweet(raw), avatar: await storeAvatar(raw) }];
      } catch {
        // A missing tweet falls back to a plain link instead of failing the build.
        return undefined;
      }
    }),
  );
  return Object.fromEntries(entries.filter((entry) => entry !== undefined));
}
