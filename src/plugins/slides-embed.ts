import { defineHastPlugin } from "satteri";
import type { Element, ElementContent, Properties } from "hast";

import { slidesEmbedClasses } from "../styles/slides-embed";

function h(
  tagName: string,
  properties: Properties,
  children: ElementContent[] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

const text = (value: string): ElementContent => ({ type: "text", value });

// A deck that scripts/build-slides.ts writes to dist/slides/<name>/.
const deckPath = /^\/slides\/[a-z0-9-]+\/$/;

// Matches a paragraph that is exactly `@[slides](/slides/name/ "Title")`.
export function createSlidesEmbedPlugin() {
  return defineHastPlugin({
    element: {
      filter: [],
      visit(node, ctx) {
        if (node.tagName !== "p" || node.children.length !== 2) return;
        const [marker, link] = node.children;
        if (marker.type !== "text" || marker.value !== "@") return;
        if (link.type !== "element" || link.tagName !== "a") return;
        if (ctx.textContent(link) !== "slides") return;
        const href = link.properties?.href;
        if (typeof href !== "string" || !deckPath.test(href)) return;
        const title = link.properties?.title;
        const name = typeof title === "string" && title ? title : "スライド";
        ctx.replaceNode(
          node,
          h("figure", { className: [slidesEmbedClasses.figure] }, [
            h("iframe", {
              className: [slidesEmbedClasses.frame],
              src: href,
              title: name,
              loading: "lazy",
              allow: "fullscreen",
            }),
            h("figcaption", { className: [slidesEmbedClasses.caption] }, [
              text(`${name} · `),
              h("a", { href, target: "_blank" }, [text("全画面で開く")]),
            ]),
          ]),
        );
      },
    },
    name: "slides-embed-v1",
  });
}
