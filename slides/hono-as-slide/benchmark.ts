// hinote's benchmark, fetched each time the deck is built, so the slide shows
// the latest measurement: https://halqme.github.io/hinote/
const source = "https://halqme.github.io/hinote/latest.json";

type Row = {
  tool: string;
  version: string;
  packages: number;
  buildSeconds: number;
};
type Report = { measuredAt: string; rows: Row[] };

// The tools in the order the chart reveals them, by their row in the report.
const tools = [
  { name: "hinote", row: "hinote release" },
  { name: "hono-decks", row: "hono-decks" },
  { name: "Marp", row: "marp" },
  { name: "Slidev", row: "slidev" },
];

export type Benchmark = {
  /** The day it was measured, in Japan, as 2026-12-13. */
  measuredOn: string;
  tools: Row[];
};

export async function fetchBenchmark(): Promise<Benchmark> {
  const response = await fetch(source);
  if (!response.ok)
    throw new Error(`${source} responded with HTTP ${response.status}`);
  const report: Report = await response.json();
  return {
    measuredOn: new Date(report.measuredAt).toLocaleDateString("sv-SE", {
      timeZone: "Asia/Tokyo",
    }),
    tools: tools.map(({ name, row }) => {
      const found = report.rows.find((r) => r.tool === row);
      if (!found) throw new Error(`${source} has no row for "${row}"`);
      return {
        tool: name,
        version: found.version,
        packages: found.packages,
        buildSeconds: found.buildSeconds,
      };
    }),
  };
}
