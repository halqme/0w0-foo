import { fileImports, isDeck, presenter } from "@hinotejs/core/internal";
import type { AnyHinote } from "@hinotejs/core/internal";
import { Hono } from "hono";
import { toSSG } from "hono/ssg";
import { existsSync, statSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build as viteBuild, runnerImport, type Plugin } from "vite-plus";

export type BuildFile = { path: string; content: string | Uint8Array };

export type BuildOptions = {
  /** Also write presenter pages (`presenter/`, `presenter/<n>/`). */
  presenter?: boolean;
  /** Write the files here as well as returning them. */
  outDir?: string;
};

const SCRIPTS_DIR = "_hinote/scripts";

// Hinote decks import their CSS as text: `import style from "./style.css"
// with { type: "text" }`. Vite reads such a file with `?raw`.
const cssAsText: Plugin = {
  name: "slides:css-as-text",
  enforce: "pre",
  async resolveId(source, importer) {
    if (!importer || !source.endsWith(".css")) return null;
    const resolved = await this.resolve(source, importer, { skipSelf: true });
    return resolved ? `${resolved.id}?raw` : null;
  },
};

const jsx = (importSource: string) => ({
  jsx: { runtime: "automatic" as const, importSource, development: false },
});

// Runs deck.tsx through Vite's module runner, the same pipeline the rest of
// the site builds with. Each call reads the files again, so a dev rebuild
// sees every edit.
async function loadDeck(file: string): Promise<AnyHinote> {
  const { module } = await runnerImport<{ default?: unknown }>(file, {
    configFile: false,
    envFile: false,
    publicDir: false,
    logLevel: "silent",
    root: dirname(file),
    oxc: jsx("hono/jsx"),
    plugins: [cssAsText],
  });
  if (!isDeck(module.default))
    throw new Error(`${file}: the default export must be a Hinote.`);
  return module.default;
}

// A <Script> points at its source file; a published package may point at
// built .js next to a .ts source.
function scriptSource(path: string) {
  if (existsSync(path) || !/\.[cm]?js$/.test(path)) return path;
  const stem = path.replace(/\.([cm]?)js$/, ".$1ts");
  return [stem, `${stem}x`].find((source) => existsSync(source)) ?? path;
}

// Bundles the deck's <Script> modules for the browser with Vite, then points
// the deck's import map at the bundles and serves them from the deck.
async function bundleScripts(deck: AnyHinote, root: string) {
  const sources = new Map(
    fileImports(await deck.render()).map((href) => [
      scriptSource(fileURLToPath(href)),
      href,
    ]),
  );
  const files = new Map<string, string>();
  if (sources.size === 0) return files;

  const result = await viteBuild({
    configFile: false,
    envFile: false,
    publicDir: false,
    logLevel: "silent",
    root,
    oxc: jsx("hono/jsx/dom"),
    build: {
      write: false,
      modulePreload: false,
      rolldownOptions: {
        input: [...sources.keys()],
        preserveEntrySignatures: "strict",
        output: {
          format: "es",
          entryFileNames: "[name]-[hash].js",
          chunkFileNames: "chunk-[hash].js",
        },
      },
    },
  });
  const imports: Record<string, string> = {};
  for (const output of [result].flat()) {
    if (!("output" in output)) continue;
    for (const chunk of output.output) {
      if (chunk.type !== "chunk") continue;
      files.set(chunk.fileName, chunk.code);
      const href = chunk.facadeModuleId && sources.get(chunk.facadeModuleId);
      if (chunk.isEntry && href)
        imports[href] = `./${SCRIPTS_DIR}/${chunk.fileName}`;
    }
  }
  deck.importMap = { ...deck.importMap, ...imports };
  deck.get(`/${SCRIPTS_DIR}/:name`, (c) => {
    const code = files.get(c.req.param("name"));
    return code === undefined
      ? c.notFound()
      : c.body(code, 200, {
          "content-type": "text/javascript; charset=utf-8",
        });
  });
  return files;
}

// Files the deck refers to by a relative URL, such as <img src="cat.png">,
// copied when they sit inside the deck's directory.
async function deckAssets(html: string, root: string) {
  const assets: BuildFile[] = [];
  const seen = new Set<string>();
  for (const [, url = ""] of html.matchAll(
    /\s(?:src|href|poster)="([^"]*)"/gi,
  )) {
    if (!url || /^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(url)) continue;
    let path: string;
    try {
      path = posix.normalize(decodeURIComponent(url.replace(/[?#].*$/, "")));
    } catch {
      continue;
    }
    const source = resolve(root, path);
    if (seen.has(path) || !source.startsWith(`${root}${sep}`)) continue;
    if (!existsSync(source) || !statSync(source).isFile()) continue;
    seen.add(path);
    assets.push({ path, content: new Uint8Array(await readFile(source)) });
  }
  return assets;
}

/** Builds a deck into the files of a static site, like `hinote build`. */
export async function buildDeck(
  file: string,
  options: BuildOptions = {},
): Promise<BuildFile[]> {
  const root = dirname(file);
  const deck = await loadDeck(file);
  const scripts = await bundleScripts(deck, root);

  const app = new Hono();
  if (options.presenter !== undefined)
    app.use("*", presenter({ enabled: options.presenter }));
  app.route("/", deck);

  const entries = new Map<string, string | Uint8Array>();
  const result = await toSSG(
    app,
    {
      mkdir: async () => undefined,
      writeFile: async (path, data) => {
        entries.set(path.replaceAll("\\", "/").replace(/^\.?\/+/, ""), data);
      },
    },
    { dir: "." },
  );
  if (!result.success) throw result.error ?? new Error("toSSG failed");
  for (const [name, code] of scripts)
    entries.set(`${SCRIPTS_DIR}/${name}`, code);
  for (const asset of await deckAssets(await deck.render(), root))
    entries.set(asset.path, asset.content);

  const files = [...entries].map(([path, content]) => ({ path, content }));
  if (options.outDir) {
    for (const { path, content } of files) {
      const target = join(options.outDir, path);
      if (relative(options.outDir, target).startsWith("..")) continue;
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, content);
    }
  }
  return files;
}
