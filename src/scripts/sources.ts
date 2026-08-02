import { searchSources, SOURCES } from "../sources/registry";

/**
 * Smoke-test the source layer: search across every connector for a query.
 *   pnpm sources "Geregu Power"
 */
async function main() {
  const query = process.argv.slice(2).join(" ");
  if (!query) {
    // eslint-disable-next-line no-console
    console.error(`usage: pnpm sources "<query>"\nconnectors: ${SOURCES.map((s) => s.id).join(", ")}`);
    process.exit(1);
  }
  const results = await searchSources(query, { perSourceLimit: 4 });
  // eslint-disable-next-line no-console
  console.log(`\n${results.length} results for "${query}" (${SOURCES.length} connectors)\n`);
  for (const r of results.slice(0, 30)) {
    // eslint-disable-next-line no-console
    console.log(`[${r.sourceClass}/${r.source}] ${r.title}\n   ${r.url}${r.snippet ? `\n   ${r.snippet.slice(0, 140)}` : ""}\n`);
  }
  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
