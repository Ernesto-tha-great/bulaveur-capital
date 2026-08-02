import { deepResearch } from "../research/engine";
import { storeResearchReport } from "../research/store";
import { logger } from "../core/logger";

/**
 * Run the deep-research engine on any subject and store the full cited report.
 *   pnpm research "Geregu Power" equity
 *   pnpm research "Nigeria sovereign" fixed_income
 *   pnpm research "tokenized treasuries market"
 */
const PROFILES = ["equity", "fixed_income", "sector", "deep_research"];

async function main() {
  const args = process.argv.slice(2);
  const last = args[args.length - 1];
  const profile = last && PROFILES.includes(last) ? args.pop() : undefined;
  const subject = args.join(" ");
  if (!subject) {
    // eslint-disable-next-line no-console
    console.error(`usage: pnpm research "<subject>" [${PROFILES.join("|")}]`);
    process.exit(1);
  }

  const r = await deepResearch(subject, profile);
  const report = await storeResearchReport(r);
  logger.info(
    { report: report.id, findings: r.findings.length, costUsd: r.costUsd.toFixed(4), flags: r.fabricationFlags.length },
    "research.stored",
  );
  // eslint-disable-next-line no-console
  console.log("\n" + r.bodyMarkdown + "\n\n─── TEASER ───\n" + r.teaser + "\n\n─── TWEET ───\n" + r.tweet);
  if (r.fabricationFlags.length) {
    // eslint-disable-next-line no-console
    console.log("\n⚠️ fabrication-guard flags:", r.fabricationFlags.join(", "));
  }
  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
