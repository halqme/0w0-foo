import { defineHastPlugin } from "satteri";
import type { Element, ElementContent, Properties } from "hast";

import { calloutClasses } from "../styles/callout";
import { iconSm } from "../styles/ui";

function h(
  tagName: string,
  properties: Properties,
  children: ElementContent[] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

const marker = /^\[!details\][ \t]*([^\n]*)(?:\n|$)/i;

// BlogPost.astro animates `.post-details` and `.details-chevron` like its table of contents.
const root = `post-details ${calloutClasses.box}`;

const chevron = h(
  "span",
  { className: [iconSm, "details-chevron"], ariaHidden: "true" },
  [
    h(
      "svg",
      {
        xmlns: "http://www.w3.org/2000/svg",
        viewBox: "0 0 24 24",
        width: "100%",
        height: "100%",
        fill: "none",
        style: "display:block",
      },
      [
        h("path", {
          fill: "none",
          stroke: "currentColor",
          strokeLinecap: "round",
          strokeLinejoin: "round",
          strokeWidth: "2",
          d: "m9 18l6-6l-6-6",
        }),
      ],
    ),
  ],
);

// Turns a quote that starts like a GitHub alert, `[!DETAILS]`, into a closed disclosure.
//   > [!DETAILS] Summary text
//   > Hidden body
export function createDetailsPlugin() {
  return defineHastPlugin({
    element: {
      filter: [],
      visit(node, ctx) {
        if (node.tagName !== "blockquote") return;
        const first = node.children.find((child) => child.type === "element");
        if (first?.type !== "element" || first.tagName !== "p") return;
        const lead = first.children[0];
        if (lead?.type !== "text") return;
        const match = marker.exec(lead.value);
        if (!match) return;
        const title = match[1].trim() || "詳細";

        const rest = lead.value.slice(match[0].length);
        const firstRest: ElementContent[] = [
          ...(rest ? [{ type: "text" as const, value: rest }] : []),
          ...first.children.slice(1),
        ];
        const after = node.children.slice(node.children.indexOf(first) + 1);
        ctx.replaceNode(
          node,
          h("details", { className: [root] }, [
            h(
              "summary",
              { className: [calloutClasses.title, calloutClasses.summary] },
              [structuredClone(chevron), { type: "text", value: title }],
            ),
            h("div", { className: [calloutClasses.body] }, [
              ...(firstRest.length > 0 ? [h("p", {}, firstRest)] : []),
              ...after,
            ]),
          ]),
        );
      },
    },
    name: "details-v3",
  });
}
