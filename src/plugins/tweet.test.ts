import { describe, expect, it } from "vite-plus/test";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { createTweetPlugin } from "./tweet";
import { parseTweet, type TweetData } from "../lib/tweet";

const href = "https://x.com/someone/status/123";
const tweet: TweetData = parseTweet({
  id_str: "123",
  text: "こんにちは 🍀 #tag\nhttps://t.co/x &amp; more",
  created_at: "2026-11-29T09:16:22.000Z",
  display_text_range: [0, 38],
  user: { name: "Someone", screen_name: "someone" },
  entities: {
    hashtags: [{ indices: [8, 12], text: "tag" }],
    urls: [
      {
        indices: [13, 27],
        expanded_url: "https://example.test/a",
        display_url: "example.test/a",
      },
    ],
  },
});

async function render(
  source: string,
  tweets: Record<string, TweetData> = { "123": tweet },
) {
  const processor = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    hastPlugins: [createTweetPlugin(tweets)],
  });
  return (await processor.render(source)).code;
}

describe("tweet embeds in Markdown", () => {
  it("renders the tweet as static HTML without third-party scripts", async () => {
    const code = await render(`@[tweet](${href})`);
    expect(code).toContain("<blockquote");
    expect(code).toContain("こんにちは 🍀 ");
    expect(code).toContain('<a href="https://x.com/hashtag/tag">#tag</a>');
    expect(code).toContain(
      '<a href="https://example.test/a">example.test/a</a>',
    );
    expect(code).toContain(" &amp; more");
    expect(code).toContain('href="https://x.com/someone/status/123"');
    expect(code).toContain("Someone");
    expect(code).not.toContain("<script");
  });

  it("serves the author's avatar from the site through Astro's image pipeline", async () => {
    const avatar = "/.astro/link-card-images/avatar.png";
    const processor = await createSatteriMarkdownProcessor({
      syntaxHighlight: false,
      hastPlugins: [createTweetPlugin({ "123": { ...tweet, avatar } })],
    });
    const result = await processor.render(`@[tweet](${href})`);
    expect(result.metadata.localImagePaths).toEqual([avatar]);
    expect(result.code).toContain("__ASTRO_IMAGE_");
    expect(result.code).not.toContain("twimg.com");
    expect((await render(`@[tweet](${href})`)).includes("<img")).toBe(false);
  });

  it("falls back to a link when the tweet could not be fetched", async () => {
    const code = await render(`@[tweet](${href})`, {});
    expect(code).toContain(`<a href="${href}">${href}</a>`);
    expect(code).not.toContain("<blockquote");
  });

  it.each([
    `[tweet](${href})`,
    `@[tweet](${href}) text`,
    "@[tweet](https://example.test/a)",
  ])("leaves other Markdown alone: %s", async (source) => {
    expect(await render(source)).not.toContain("<blockquote");
  });
});
