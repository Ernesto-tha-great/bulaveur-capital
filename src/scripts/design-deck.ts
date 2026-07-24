import { BudgetLedger } from "../core/models/model-router";
import { prisma } from "../core/db";
import { logger } from "../core/logger";
import { designDeck } from "../fundraising/deck";
import { ARCHETYPE_ANGLE, type FunderArchetype } from "../fundraising/storyteller";

/**
 * Design a new pitch deck for a funder (optionally tied to an opportunity),
 * grounded in the Piron knowledgebase and the latest uploaded current deck.
 * Stores a Deck (structured slides) for review.
 *   pnpm deck:design <archetype> "<funder>" [opportunityId]
 */
async function main() {
  const archetype = process.argv[2] as FunderArchetype | undefined;
  const funder = process.argv[3];
  const opportunityId = process.argv[4];
  if (!funder || !archetype || !(archetype in ARCHETYPE_ANGLE)) {
    // eslint-disable-next-line no-console
    console.error(`usage: pnpm deck:design <archetype> "<funder>" [opportunityId]\narchetypes: ${Object.keys(ARCHETYPE_ANGLE).join(", ")}`);
    process.exit(1);
  }

  // Ground the design in the team's current deck / brand if one was uploaded.
  const reference = (await prisma.deckAsset.findFirst({ orderBy: { createdAt: "desc" } }))?.extractedText ?? undefined;

  const ledger = new BudgetLedger();
  const designed = await designDeck({ funder, archetype, reference }, ledger);

  const deck = await prisma.deck.create({
    data: {
      opportunityId: opportunityId ?? null,
      title: designed.deck.title,
      audience: funder,
      slides: designed.deck.slides as never,
      status: "in_review",
    },
  });

  logger.info(
    { deck: deck.id, slides: designed.deck.slides.length, hype: designed.messaging.hype.length, costUsd: ledger.totalUsd.toFixed(4) },
    "deck.designed",
  );
  // eslint-disable-next-line no-console
  console.log(`\n${designed.deck.title}\n` + designed.deck.slides.map((s) => `${s.n}. ${s.title} — ${s.body}`).join("\n") + "\n");
  if (designed.messaging.hype.length) {
    // eslint-disable-next-line no-console
    console.log("⛔ hype to fix before pitching:", designed.messaging.hype.join(", "));
  }
  process.exit(0);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "deck.fatal");
  process.exit(1);
});
