import { appendFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  blogPostId,
  duePostIds,
  missingLiveIds,
  readLiveIds,
  scheduledPostFromMarkdown,
} from "../src/lib/publish";

// Read from workers.dev: Cloudflare's zone security on 0w0.foo blocks GitHub Actions.
const PUBLISH_STATE_URL = process.env.PUBLISH_STATE_URL;
if (!PUBLISH_STATE_URL) {
  throw new Error("PUBLISH_STATE_URL is unset");
}

const directory = join(process.cwd(), "src/content/blog");
const files = (await readdir(directory, { recursive: true })).filter((file) =>
  file.endsWith(".md"),
);
const posts = await Promise.all(
  files.map(async (file) => {
    const markdown = await readFile(join(directory, file), "utf8");
    return scheduledPostFromMarkdown(blogPostId(file), markdown);
  }),
);
const missing = missingLiveIds(
  duePostIds(posts),
  await readLiveIds(
    await fetch(PUBLISH_STATE_URL, {
      cache: "no-store",
      headers: { accept: "application/json" },
    }),
  ),
);

if (missing.length === 0) {
  console.log("No post is due and missing from production.");
} else {
  console.log(`Due and not live:\n${missing.join("\n")}`);
}

const output = process.env.GITHUB_OUTPUT;
if (output) {
  appendFileSync(output, `deploy=${missing.length > 0}\n`);
}
