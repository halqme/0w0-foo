import { describe, expect, it } from "vite-plus/test";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { createSlidesEmbedPlugin } from "./slides-embed";

async function render(source: string) {
  const processor = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    hastPlugins: [createSlidesEmbedPlugin()],
  });
  return (await processor.render(source)).code;
}

describe("slide deck embeds in Markdown", () => {
  it("embeds the deck in a frame with a link to open it alone", async () => {
    const code = await render('@[slides](/slides/talk/ "My talk")');
    expect(code).toContain("<iframe");
    expect(code).toContain('src="/slides/talk/"');
    expect(code).toContain('title="My talk"');
    expect(code).toContain('loading="lazy"');
    expect(code).toContain('<a href="/slides/talk/" target="_blank">');
  });

  it("names the frame even without a title", async () => {
    expect(await render("@[slides](/slides/talk/)")).toContain(
      'title="スライド"',
    );
  });

  it.each([
    "[slides](/slides/talk/)",
    "@[slides](/slides/talk/) text",
    "@[slides](https://example.test/slides/talk/)",
    "@[slides](/blog/talk/)",
  ])("leaves other Markdown alone: %s", async (source) => {
    expect(await render(source)).not.toContain("<iframe");
  });
});
