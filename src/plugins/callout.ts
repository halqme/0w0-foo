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

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: "2",
};

// GitHub alert kinds, with Lucide icon paths.
const kinds = {
  note: { label: "メモ", paths: ["M12 16v-4m0-4h.01"], circle: true },
  tip: {
    label: "ヒント",
    paths: [
      "M15 14c.2-1 .7-1.7 1.5-2.5c1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5c.7.7 1.3 1.5 1.5 2.5m0 4h6m-5 4h4",
    ],
  },
  important: {
    label: "重要",
    paths: [
      "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM12 7v4m0 4h.01",
    ],
  },
  warning: {
    label: "注意",
    paths: [
      "m21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4m0 4h.01",
    ],
  },
  caution: {
    label: "警告",
    paths: [
      "M12 16h.01M12 8v4m3.312-10a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586l-4.688-4.688A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2z",
    ],
  },
} satisfies Record<
  string,
  { label: string; paths: string[]; circle?: boolean }
>;

type Kind = keyof typeof kinds;

const isKind = (value: string): value is Kind => Object.hasOwn(kinds, value);

function icon(kind: Kind): Element {
  const spec: { paths: string[]; circle?: boolean } = kinds[kind];
  return h("span", { className: [iconSm], ariaHidden: "true" }, [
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
        ...(spec.circle
          ? [h("circle", { ...stroke, cx: "12", cy: "12", r: "10" })]
          : []),
        ...spec.paths.map((d) => h("path", { ...stroke, d })),
      ],
    ),
  ]);
}

const marker =
  /^\[!(note|tip|important|warning|caution)\][ \t]*([^\n]*)(?:\n|$)/i;

// Turns a GitHub alert quote into a callout.
//   > [!NOTE] Optional title
//   > Body
export function createCalloutPlugin() {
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
        const kind = match[1].toLowerCase();
        if (!isKind(kind)) return;
        const title = match[2].trim() || kinds[kind].label;

        const rest = lead.value.slice(match[0].length);
        const firstRest: ElementContent[] = [
          ...(rest ? [{ type: "text" as const, value: rest }] : []),
          ...first.children.slice(1),
        ];
        const after = node.children.slice(node.children.indexOf(first) + 1);
        ctx.replaceNode(
          node,
          h(
            "div",
            {
              className: [calloutClasses.root],
              dataCallout: kind,
              role: "note",
            },
            [
              h("p", { className: [calloutClasses.title] }, [
                icon(kind),
                { type: "text", value: title },
              ]),
              ...(firstRest.length > 0 ? [h("p", {}, firstRest)] : []),
              ...after,
            ],
          ),
        );
      },
    },
    name: "callout-v1",
  });
}
