import { describe, expect, it } from "vite-plus/test";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { createCalloutPlugin } from "./callout";

async function render(source: string) {
  const processor = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    hastPlugins: [createCalloutPlugin()],
  });
  return (await processor.render(source)).code;
}

describe("GitHub alert callouts in Markdown", () => {
  it("renders the kind's label and keeps the body as Markdown", async () => {
    const code = await render(
      "> [!NOTE]\n> 本文の `code` です。\n>\n> 次の段落",
    );
    expect(code).toMatch(/^<div /);
    expect(code).toContain('data-callout="note" role="note"');
    expect(code).not.toContain("<blockquote");
    expect(code).not.toContain("[!NOTE]");
    expect(code).toMatch(/<\/svg><\/span>メモ<\/p>/);
    expect(code).toContain("<p>本文の <code>code</code> です。</p>");
    expect(code).toContain("<p>次の段落</p>");
  });

  it("uses a title written after the marker", async () => {
    const code = await render("> [!warning] 破壊的変更\n> 本文");
    expect(code).toContain('data-callout="warning"');
    expect(code).toMatch(/<\/span>破壊的変更<\/p>/);
    expect(code).not.toContain("注意");
  });

  it.each([
    ["TIP", "ヒント"],
    ["IMPORTANT", "重要"],
    ["CAUTION", "警告"],
  ])("labels %s callouts", async (kind, label) => {
    expect(await render(`> [!${kind}]\n> 本文`)).toContain(`${label}</p>`);
  });

  it.each(["> ふつうの引用", "> [!UNKNOWN]\n> 本文", "[!NOTE] 段落"])(
    "leaves other text alone: %s",
    async (source) => {
      expect(await render(source)).not.toContain("data-callout");
    },
  );
});
