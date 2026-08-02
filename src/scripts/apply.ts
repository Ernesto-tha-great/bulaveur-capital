import { BudgetLedger } from "../core/models/model-router";
import { prisma } from "../core/db";
import { logger } from "../core/logger";
import { buildApplication } from "../fundraising/application-builder";
import { researchFunder } from "../fundraising/funder-research";
import { ARCHETYPE_ANGLE, type FunderArchetype } from "../fundraising/storyteller";
import type { FormField } from "../fundraising/intake";

/**
 * Build a tailored, field-by-field application for an existing opportunity whose
 * fields were captured by intake. Stores a FundingApplication (per-field answers +
 * joined content) for human review.
 *   pnpm apply <opportunityId> <archetype>
 */
async function main() {
  const oppId = process.argv[2];
  const archetype = process.argv[3] as FunderArchetype | undefined;
  if (!oppId || !archetype || !(archetype in ARCHETYPE_ANGLE)) {
    // eslint-disable-next-line no-console
    console.error(`usage: pnpm apply <opportunityId> <archetype>\narchetypes: ${Object.keys(ARCHETYPE_ANGLE).join(", ")}`);
    process.exit(1);
  }

  const opp = await prisma.fundingOpportunity.findUnique({ where: { id: oppId } });
  if (!opp) {
    // eslint-disable-next-line no-console
    console.error(`opportunity ${oppId} not found`);
    process.exit(1);
  }
  const fields = (opp.fields as unknown as FormField[] | null) ?? [];
  if (fields.length === 0) {
    // eslint-disable-next-line no-console
    console.error("opportunity has no fields — run intake first (POST /api/opportunities/:id/intake)");
    process.exit(1);
  }

  const ledger = new BudgetLedger();
  const funderContext = await researchFunder(opp.funder, ledger);
  const built = await buildApplication(
    { funder: opp.funder, archetype, fields, priorities: opp.priorities ?? undefined, funderContext },
    ledger,
  );

  await prisma.fundingApplication.create({
    data: { opportunityId: opp.id, archetype, content: built.content, answers: built.answers as never, status: "in_review" },
  });
  await prisma.fundingOpportunity.update({ where: { id: opp.id }, data: { status: "in_review" } });

  logger.info(
    { opp: opp.id, fields: fields.length, flagged: built.flagged.length, costUsd: ledger.totalUsd.toFixed(4) },
    "apply.done",
  );
  // eslint-disable-next-line no-console
  console.log("\n" + built.content + "\n");
  if (built.flagged.length) {
    // eslint-disable-next-line no-console
    console.log("⛔ fields with hype to fix before submit:", built.flagged.join(", "));
  }
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "apply.fatal");
  process.exit(1);
});
