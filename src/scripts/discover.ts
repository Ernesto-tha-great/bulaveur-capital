import { BudgetLedger } from "../core/models/model-router";
import { logger } from "../core/logger";
import { discoverAndStore } from "../fundraising/discovery";

/**
 * Scout funding opportunities for Piron and add them to the pipeline as `scouted`.
 * Discovery proposes; a human verifies before applying.
 *   pnpm discover                 # broad scout
 *   pnpm discover "africa fintech grants"
 */
async function main() {
  const focus = process.argv.slice(2).join(" ") || undefined;
  const ledger = new BudgetLedger();
  const res = await discoverAndStore(focus, ledger);
  logger.info({ ...res, costUsd: ledger.totalUsd.toFixed(4) }, "discover.done");
  // eslint-disable-next-line no-console
  console.log(`Scouted ${res.total}; added ${res.created} new opportunities. See GET /api/opportunities.`);
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "discover.fatal");
  process.exit(1);
});
