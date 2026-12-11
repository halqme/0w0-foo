import { describe, expect, it } from "vite-plus/test";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { createDetailsPlugin } from "./details";

async function render(source: string) {
  const processor = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    hastPlugins: [createDetailsPlugin()],
  });
  return (await processor.render(source)).code;
}

describe("details quotes in Markdown", () => {
  it("turns the first line into the summary and hides the rest", async () => {
    const code = await render(
      "> [!DETAILS] バージョンについて……\n> 本文の `code` です。\n>\n> 次の段落",
    );
    expect(code).toMatch(/^<details class="post-details /);
    expect(code).toContain("<summary ");
    expect(code).not.toContain("<details open");
    expect(code).not.toContain("<blockquote");
    expect(code).toMatch(/<\/svg><\/span>バージョンについて……<\/summary>/);
    expect(code).toContain("<p>本文の <code>code</code> です。</p>");
    expect(code).toContain("<p>次の段落</p>");
  });

  it("keeps a summary-only disclosure without an empty paragraph", async () => {
    const code = await render("> [!details] タイトルだけ");
    expect(code).toContain("タイトルだけ</summary>");
    expect(code).not.toContain("<p></p>");
  });

  it("labels a disclosure without a title", async () => {
    expect(await render("> [!DETAILS]\n> 本文")).toContain("詳細</summary>");
  });

  it.each([
    "> ふつうの引用",
    "> details 古い書き方",
    "> [!DETAIL] 綴り違い",
    "[!DETAILS] 本文の段落",
  ])("leaves other text alone: %s", async (source) => {
    expect(await render(source)).not.toContain("<details");
  });
});
