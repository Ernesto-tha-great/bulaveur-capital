import { BudgetLedger } from "../core/models/model-router";
import { prisma } from "../core/db";
import { logger } from "../core/logger";
import { runEquityDesk, formatEquityNote, rankEquityIdeas } from "../agents/equity-desk";
import { checkFabrication } from "../agents/fabrication";

/**
 * Run the global equity desk on one name → store an equity_note + ranked
 * recommendations (each with its cross-asset read-through).
 *   pnpm equity AAPL
 */
async function main() {
  const ticker = process.argv[2];
  if (!ticker) {
    // eslint-disable-next-line no-console
    console.error("usage: pnpm equity <ticker>   e.g. pnpm equity AAPL");
    process.exit(1);
  }

  const ledger = new BudgetLedger();
  const result = await runEquityDesk(ticker, ledger);
  const body = formatEquityNote(result);
  const fab = checkFabrication(body, result.dataContext);

  const note = await prisma.researchNote.create({
    data: { kind: "equity_note", title: `${result.entity} (${result.ticker}) equity desk`, body, status: "in_review" },
  });
  for (const i of rankEquityIdeas(result.read.ideas)) {
    await prisma.recommendation.create({
      data: {
        noteId: note.id,
        action: i.action,
        rationale: `${i.thesis} Read-through: ${i.readThrough}`,
        conviction: i.conviction,
        actionability: i.actionability,
        shareability: i.shareability,
        horizon: i.horizon,
      },
    });
  }

  logger.info({ ticker: result.ticker, ideas: result.read.ideas.length, flagged: fab.flagged.length, costUsd: ledger.totalUsd.toFixed(4) }, "equity.done");
  // eslint-disable-next-line no-console
  console.log("\n" + body + "\n");
  if (fab.flagged.length) {
    // eslint-disable-next-line no-console
    console.log("⚠️ fabrication-guard flags:", fab.flagged.join(", "));
  }
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "equity.fatal");
  process.exit(1);
});
