import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ingestDocument } from "../core/rag/store";
import { logger } from "../core/logger";

/**
 * Ingest the Piron knowledgebase (src/knowledge/piron/*.md) into RAG so the
 * fundraising agents ground their storytelling in real facts — never inventing
 * traction, terms, or team details. Re-run after editing the knowledgebase.
 *   pnpm ingest:piron
 * Needs the embed model (Ollama) + a database, like any RAG ingest.
 */
const KB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "knowledge", "piron");

async function main() {
  const files = readdirSync(KB_DIR).filter((f) => f.endsWith(".md"));
  let n = 0;
  for (const file of files) {
    const content = readFileSync(join(KB_DIR, file), "utf8");
    if (content.trim().length < 50) continue;
    await ingestDocument({
      source: "piron-kb",
      title: `Piron KB: ${file.replace(/\.md$/, "")}`,
      content,
      metadata: { kb: "piron", doc: file },
    });
    n++;
  }
  logger.info({ ingested: n, of: files.length }, "piron.kb.ingest.done");
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "piron.kb.ingest.fatal");
  process.exit(1);
});
