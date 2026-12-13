/** @jsxImportSource hono/jsx/dom */
import { clientModule, renderInto } from "@hinotejs/core";
import { signal } from "hono/jsx/signal";

type Request = {
  id: number;
  path: string;
  ms: number;
  status?: number;
};

// The page's own requests for slide routes, read from the Resource Timing
// API: the page it opened with, each slide it fetched, and the ones it
// prefetched while idle.
export default clientModule(import.meta.url, (hinote) => {
  const requests = signal<Request[]>([]);
  const root = new URL(".", document.baseURI).pathname;
  // `4`, `4.html`, `4/`, or `4/index.html`, and the deck root, as the deck
  // is served with or without trailing slashes.
  const slideRoute = /^(presenter\/?)?(\d+\/?)?$/;
  let next = 0;

  const add = (entries: PerformanceEntryList) => {
    const found = entries.flatMap((entry) => {
      const url = new URL(entry.name);
      if (!url.pathname.startsWith(root)) return [];
      const route = url.pathname
        .slice(root.length)
        .replace(/(^|\/)index\.html$/, "$1")
        .replace(/\.html$/, "");
      if (!slideRoute.test(route)) return [];
      const status =
        entry instanceof PerformanceResourceTiming
          ? entry.responseStatus
          : undefined;
      return [
        {
          id: next++,
          path: `/${route}`,
          ms: Math.round(entry.duration),
          status: status || undefined,
        },
      ];
    });
    if (found.length > 0) {
      requests.value = [...requests.value, ...found].slice(-7);
    }
  };

  add(performance.getEntriesByType("navigation"));
  add(performance.getEntriesByType("resource"));
  new PerformanceObserver((list) => add(list.getEntries())).observe({
    type: "resource",
  });

  const Log = () => (
    <ol class="log">
      {requests.value.map((request) => (
        <li key={request.id} class="log-line">
          <span class="log-method">GET</span>
          <span class="log-path">{request.path}</span>
          <span class="log-status">{request.status ?? ""}</span>
          <span class="log-ms">{request.ms} ms</span>
        </li>
      ))}
    </ol>
  );

  hinote.mount(".request-log", (slot) => renderInto(<Log />, slot));
});
