export const PUBLISH_TIME_ZONE = "Asia/Tokyo";

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function calendarDate(
  instant: Date,
  timeZone = PUBLISH_TIME_ZONE,
): string {
  if (Number.isNaN(instant.valueOf())) {
    throw new Error("invalid date");
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function isLivePost(
  post: { published: boolean; published_at: Date },
  now = new Date(),
): boolean {
  return post.published && calendarDate(post.published_at) <= calendarDate(now);
}

export function blogPostId(relativePath: string): string {
  const normalized = relativePath.split(/[\\/]/).join("/");
  if (!normalized.endsWith(".md") || normalized.endsWith("/.md")) {
    throw new Error(`${relativePath}: expected a markdown file`);
  }
  return normalized.slice(0, -".md".length);
}

export function scheduledPostFromMarkdown(
  id: string,
  markdown: string,
): { id: string; published: boolean; publishedAt: Date } {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    throw new Error(`${id}: missing frontmatter`);
  }

  let published: boolean | undefined;
  let publishedAt: string | undefined;
  for (const line of match[1].split(/\r?\n/)) {
    if (line.startsWith("published:")) {
      const value = line.slice("published:".length).trim();
      if (value !== "true" && value !== "false") {
        throw new Error(`${id}: published must be true or false`);
      }
      published = value === "true";
    } else if (line.startsWith("published_at:")) {
      publishedAt = line.slice("published_at:".length).trim();
    }
  }

  if (published === undefined) {
    throw new Error(`${id}: missing published`);
  }
  const dateMatch = publishedAt?.match(DATE_ONLY);
  if (!dateMatch) {
    throw new Error(`${id}: published_at must be YYYY-MM-DD`);
  }
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const publishedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    publishedDate.getUTCFullYear() !== year ||
    publishedDate.getUTCMonth() !== month - 1 ||
    publishedDate.getUTCDate() !== day
  ) {
    throw new Error(`${id}: published_at is not a real date`);
  }

  return { id, published, publishedAt: publishedDate };
}

export function duePostIds(
  posts: { id: string; published: boolean; publishedAt: Date }[],
  now = new Date(),
): string[] {
  return posts
    .filter((post) =>
      isLivePost(
        { published: post.published, published_at: post.publishedAt },
        now,
      ),
    )
    .map((post) => post.id)
    .toSorted();
}

export function missingLiveIds(
  dueIds: readonly string[],
  liveIds: readonly string[],
): string[] {
  const live = new Set(liveIds);
  return dueIds.filter((id) => !live.has(id)).toSorted();
}

export async function readLiveIds(response: Response): Promise<string[]> {
  if (!response.ok) {
    throw new Error(`publish.json responded with HTTP ${response.status}`);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("publish.json is not JSON");
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("slugs" in body) ||
    !Array.isArray(body.slugs) ||
    !body.slugs.every((slug) => typeof slug === "string")
  ) {
    throw new Error("publish.json does not list slugs");
  }

  return body.slugs;
}
