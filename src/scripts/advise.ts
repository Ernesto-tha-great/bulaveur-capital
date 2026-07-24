import { BudgetLedger } from "../core/models/model-router";
import { prisma } from "../core/db";
import { logger } from "../core/logger";
import { adviseTreasury, formatAdvisory, type AdvisoryTopic } from "../advisory/advisory";

/**
 * Give Piron reserves/allocation/treasury advice, grounded in the EM desks' market
 * data, and store it as an AdvisoryNote.
 *   pnpm advise allocation "$2M reserves, need 6 months runway liquid, rest 6-12m horizon"
 */
const TOPICS: AdvisoryTopic[] = ["reserves", "allocation", "treasury"];

async function main() {
  const topic = process.argv[2] as AdvisoryTopic | undefined;
  const situation = process.argv[3];
  if (!topic || !situation || !TOPICS.includes(topic)) {
    // eslint-disable-next-line no-console
    console.error(`usage: pnpm advise <${TOPICS.join("|")}> "<situation>"`);
    process.exit(1);
  }

  const ledger = new BudgetLedger();
  const res = await adviseTreasury({ topic, situation }, ledger);
  const body = formatAdvisory(res.allocation);

  await prisma.advisoryNote.create({
    data: { topic, title: `Treasury advisory: ${topic}`, body, data: res.allocation as never, status: "draft" },
  });

  logger.info(
    { topic, targets: res.allocation.targets.length, costUsd: ledger.totalUsd.toFixed(4) },
    "advise.done",
  );
  // eslint-disable-next-line no-console
  console.log("\n" + body + "\n");
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "advise.fatal");
  process.exit(1);
});
