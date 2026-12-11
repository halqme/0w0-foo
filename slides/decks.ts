import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const slidesRoot = join(process.cwd(), "slides");

// Each slides/<name>/deck.tsx is a deck, served at /slides/<name>/.
export function deckNames(): string[] {
  return readdirSync(slidesRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(join(slidesRoot, name, "deck.tsx")));
}

export const deckFile = (name: string) => join(slidesRoot, name, "deck.tsx");
