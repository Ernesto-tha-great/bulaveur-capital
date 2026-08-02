import type { FundingKind } from "@prisma/client";
import { BudgetLedger } from "../core/models/model-router";
import { prisma } from "../core/db";
import { logger } from "../core/logger";
import { draftFundraisingCopy, ARCHETYPE_ANGLE, type FunderArchetype } from "../fundraising/storyteller";
import { researchFunder } from "../fundraising/funder-research";

/**
 * Draft tailored, jargon-free fundraising copy for Piron, grounded in the
 * knowledgebase and checked against the messaging guardrail, then store it as a
 * FundingOpportunity + FundingApplication for human review.
 *   pnpm fundraise category_vc "a16z crypto" "a 250-word pitch narrative"
 */
const KIND_BY_ARCHETYPE: Record<FunderArchetype, FundingKind> = {
  ecosystem_grant: "ecosystem",
  rwa_fund: "investment",
  category_vc: "investment",
  angel: "angel",
};

async function main() {
  const archetype = process.argv[2] as FunderArchetype | undefined;
  const funder = process.argv[3];
  const ask = process.argv[4] ?? "a 250-word pitch narrative for Piron Finance";
  if (!funder || !archetype || !(archetype in ARCHETYPE_ANGLE)) {
    // eslint-disable-next-line no-console
    console.error(
      `usage: pnpm fundraise <archetype> "<funder>" ["<ask>"]\narchetypes: ${Object.keys(ARCHETYPE_ANGLE).join(", ")}`,
    );
    process.exit(1);
  }

  const ledger = new BudgetLedger();
  const funderContext = await researchFunder(funder, ledger);
  const draft = await draftFundraisingCopy({ funder, archetype, ask, funderContext }, ledger);

  const opp = await prisma.fundingOpportunity.create({
    data: { name: `${funder} — ${ask}`, funder, kind: KIND_BY_ARCHETYPE[archetype], status: "drafting" },
  });
  await prisma.fundingApplication.create({
    data: { opportunityId: opp.id, archetype, content: draft.text, status: "in_review" },
  });

  logger.info(
    {
      funder,
      archetype,
      hype: draft.messaging.hype.length,
      jargon: draft.messaging.jargon.length,
      costUsd: ledger.totalUsd.toFixed(4),
    },
    "fundraise.drafted",
  );
  // eslint-disable-next-line no-console
  console.log("\n" + draft.text + "\n");
  if (draft.messaging.hype.length) {
    // eslint-disable-next-line no-console
    console.log("⛔ hype (fix before submit):", draft.messaging.hype.join(", "));
  }
  if (draft.messaging.jargon.length) {
    // eslint-disable-next-line no-console
    console.log("⚠️ jargon to translate into the reader's problem:", draft.messaging.jargon.join(", "));
  }
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "fundraise.fatal");
  process.exit(1);
});
