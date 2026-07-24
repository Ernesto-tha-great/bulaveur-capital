import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Load the Piron knowledgebase straight from disk as grounding for the fundraising
 * agents. Reading the files directly means the copywriter is always grounded in
 * real facts with no database dependency; `pnpm ingest:piron` remains for broader
 * RAG retrieval as the corpus grows.
 */
const KB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "knowledge", "piron");

/** Concatenate the knowledgebase (optionally a subset of filenames) as prompt context. */
export function loadPironContext(docs?: string[]): string {
  const files = readdirSync(KB_DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
  const pick = docs ? files.filter((f) => docs.includes(f)) : files;
  return pick.map((f) => `## ${f}\n${readFileSync(join(KB_DIR, f), "utf8")}`).join("\n\n");
}
