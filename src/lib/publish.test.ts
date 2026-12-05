import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import {
  blogPostId,
  duePostIds,
  missingLiveIds,
  readLiveIds,
  scheduledPostFromMarkdown,
} from "./publish";

const boundary = new Date("2026-12-13T15:00:00.000Z");
const beforeBoundary = new Date("2026-12-13T14:59:00.000Z");

function source(published: boolean, publishedAt: string): string {
  return `---\npublished: ${published}\npublished_at: ${publishedAt}\n---\n`;
}

describe("scheduled publishing", () => {
  it("hides a post until 00:00 on its date in Japan and shows it from then", () => {
    const post = scheduledPostFromMarkdown(
      "hono-as-slide",
      source(true, "2026-12-14"),
    );

    expect(duePostIds([post], beforeBoundary)).toEqual([]);
    expect(duePostIds([post], boundary)).toEqual(["hono-as-slide"]);
  });

  it("keeps an unpublished post hidden after its date", () => {
    const post = scheduledPostFromMarkdown(
      "draft",
      source(false, "2026-12-14"),
    );

    expect(duePostIds([post], boundary)).toEqual([]);
  });

  it("uses the markdown path, without its extension, as the post id", () => {
    expect(blogPostId("hono-as-slide.md")).toBe("hono-as-slide");
    expect(blogPostId("notes/hello.md")).toBe("notes/hello");
    expect(blogPostId("notes\\hello.md")).toBe("notes/hello");
  });

  it("rejects a publish date that is not a real calendar day", () => {
    expect(() =>
      scheduledPostFromMarkdown("bad-date", source(true, "2026-02-31")),
    ).toThrow("bad-date: published_at is not a real date");
  });

  it("rejects frontmatter that does not say whether the post is published", () => {
    expect(() =>
      scheduledPostFromMarkdown(
        "bad-flag",
        "---\npublished: yes\npublished_at: 2026-12-14\n---\n",
      ),
    ).toThrow("bad-flag: published must be true or false");
  });

  it("lists due posts that production does not yet include, without changing the inputs", () => {
    const due = ["later", "missing"];
    const live = ["later", "extra"];

    expect(missingLiveIds(due, live)).toEqual(["missing"]);
    expect(due).toEqual(["later", "missing"]);
    expect(live).toEqual(["later", "extra"]);
  });

  it("lists nothing when every due post is already live", () => {
    expect(missingLiveIds(["live"], ["live"])).toEqual([]);
    expect(missingLiveIds([], [])).toEqual([]);
  });

  it("reads the slug list and ignores other fields", async () => {
    const response = Response.json({
      timezone: "Asia/Tokyo",
      asOf: "2026-12-14",
      slugs: ["hono-as-slide"],
    });

    await expect(readLiveIds(response)).resolves.toEqual(["hono-as-slide"]);
  });

  it("fails when production has no publish list", async () => {
    const response = new Response("missing", { status: 404 });

    await expect(readLiveIds(response)).rejects.toThrow(
      "publish.json responded with HTTP 404",
    );
  });

  it("accepts every article currently in the blog directory", async () => {
    const directory = join(process.cwd(), "src/content/blog");
    const files = (await readdir(directory, { recursive: true })).filter(
      (file) => file.endsWith(".md"),
    );

    const posts = await Promise.all(
      files.map(async (file) =>
        scheduledPostFromMarkdown(
          blogPostId(file),
          await readFile(join(directory, file), "utf8"),
        ),
      ),
    );

    const ids = posts.map((post) => post.id).toSorted();
    expect(ids).toEqual(files.map((file) => blogPostId(file)).toSorted());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("fails when the publish list is not a list of slugs", async () => {
    await expect(readLiveIds(Response.json({ slugs: [1] }))).rejects.toThrow(
      "publish.json does not list slugs",
    );
    await expect(readLiveIds(Response.json("nope"))).rejects.toThrow(
      "publish.json does not list slugs",
    );
    await expect(
      readLiveIds(new Response("not-json", { status: 200 })),
    ).rejects.toThrow("publish.json is not JSON");
  });
});
