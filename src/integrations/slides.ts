import type { AstroIntegration } from "astro";
import { relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { deckFile, deckNames, slidesRoot } from "../../slides/decks";
import { buildDeck, type BuildFile } from "./slides-build";

// Decks that also get presenter pages. Anyone can open them and read the
// notes, so list a deck here only when its notes may be public.
const withPresenter = new Set(["hono-as-slide"]);

const contentTypes: Record<string, string> = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  woff2: "font/woff2",
};

const options = (name: string) => ({ presenter: withPresenter.has(name) });

// Each slides/<name>/deck.tsx is served at /slides/<name>/. `astro build`
// writes it to dist/slides/<name>/ with buildDeck(); `astro dev` serves
// the same build from memory, so a deck looks the same in both.
export function slides(): AstroIntegration {
  return {
    name: "slides",
    hooks: {
      "astro:server:setup": async ({ server, logger }) => {
        const decks = new Map<string, Map<string, BuildFile>>();
        const rebuild = async (name: string) => {
          try {
            const files = await buildDeck(deckFile(name), options(name));
            decks.set(name, new Map(files.map((file) => [file.path, file])));
          } catch (error) {
            logger.error(`slides/${name}: ${String(error)}`);
          }
        };
        await Promise.all(deckNames().map(rebuild));

        // Saving a file in slides/<name>/ rebuilds that deck and reloads the page.
        server.watcher.on("change", async (path) => {
          const from = relative(slidesRoot, path);
          if (from.startsWith("..")) return;
          const name = from.split(sep)[0];
          for (const deck of decks.has(name) ? [name] : deckNames())
            await rebuild(deck);
          server.ws.send({ type: "full-reload" });
        });

        server.middlewares.use((req, res, next) => {
          const url = new URL(req.url ?? "/", "http://localhost");
          const match = /^\/slides\/([a-z0-9-]+)(\/.*)?$/.exec(url.pathname);
          const files = match ? decks.get(match[1]) : undefined;
          if (!match || !files) {
            next();
            return;
          }
          // The deck root needs its slash: slide links are relative to it.
          if (!match[2]) {
            res.statusCode = 301;
            res.setHeader("location", `/slides/${match[1]}/`);
            res.end();
            return;
          }
          const rest = (match[2] ?? "/").slice(1);
          const file = files.get(
            rest === "" || rest.endsWith("/") ? `${rest}index.html` : rest,
          );
          if (!file) {
            // A slide without its slash: send it to the one with, as the host does.
            if (files.has(`${rest}/index.html`)) {
              res.statusCode = 301;
              res.setHeader(
                "location",
                `/slides/${match[1]}/${rest ? `${rest}/` : ""}`,
              );
              res.end();
              return;
            }
            next();
            return;
          }
          const extension = file.path.split(".").at(-1) ?? "";
          res.setHeader(
            "content-type",
            contentTypes[extension] ?? "application/octet-stream",
          );
          res.setHeader("cache-control", "no-store");
          res.end(file.content);
        });
      },
      "astro:build:done": async ({ dir, logger }) => {
        for (const name of deckNames()) {
          const outDir = fileURLToPath(new URL(`slides/${name}/`, dir));
          const files = await buildDeck(deckFile(name), {
            ...options(name),
            outDir,
          });
          logger.info(`slides/${name}: ${files.length} files`);
        }
      },
    },
  };
}
