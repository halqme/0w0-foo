/** @jsxImportSource hono/jsx/dom */
import { clientModule, renderInto } from "@hinotejs/core";
import { signal } from "hono/jsx/signal";

const kinds = ["🔥", "👏", "🤯", "🙌"] as const;
type Kind = (typeof kinds)[number];

type Flying = { id: number; kind: Kind; x: number };

const isKind = (value: unknown): value is Kind =>
  kinds.some((kind) => kind === value);

// Reactions go to every page of the deck through hinote.send: other tabs of
// this browser on a static host, every device under `hinote dev`.
export default clientModule(import.meta.url, (hinote) => {
  const counts = signal<Record<Kind, number>>({
    "🔥": 0,
    "👏": 0,
    "🤯": 0,
    "🙌": 0,
  });
  const flying = signal<Flying[]>([]);
  let next = 0;

  hinote.on("reaction", (kind: unknown) => {
    if (!isKind(kind)) return;
    counts.value = { ...counts.value, [kind]: counts.value[kind] + 1 };
    const id = next++;
    flying.value = [...flying.value, { id, kind, x: 10 + Math.random() * 80 }];
    setTimeout(() => {
      flying.value = flying.value.filter((item) => item.id !== id);
    }, 2400);
  });

  const reach =
    hinote.sync === "none"
      ? "このページでは、自分のタブにだけ届きます"
      : hinote.sync === "broadcast"
        ? "同じブラウザのタブに届きます"
        : "このデッキを開いているすべての端末に届きます";

  const Reactions = () => (
    <div class="reaction-panel">
      <div class="reaction-buttons">
        {kinds.map((kind) => (
          <button
            type="button"
            class="reaction-button"
            onClick={() => hinote.send("reaction", kind)}
          >
            <span class="reaction-emoji">{kind}</span>
            <span class="reaction-count">{counts.value[kind]}</span>
          </button>
        ))}
      </div>
      <p class="reaction-reach">{reach}</p>
      <div class="reaction-sky" aria-hidden="true">
        {flying.value.map((item) => (
          <span
            key={item.id}
            class="reaction-flying"
            style={`left: ${item.x}%`}
          >
            {item.kind}
          </span>
        ))}
      </div>
    </div>
  );

  hinote.mount(".reactions", (slot) => renderInto(<Reactions />, slot));
});
