import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { loadPironContext } from "./context";
import { checkMessaging, type MessagingResult } from "./messaging";
import { ARCHETYPE_ANGLE, type FunderArchetype } from "./storyteller";

/**
 * The deck designer. Designs a NEW, creative, story-led pitch deck per
 * application — grounded in the Piron knowledgebase, tailored to the funder, and
 * (optionally) consistent with the team's current deck/brand. Slides are
 * structured so the frontend can render and edit each one.
 */
export const SlideSchema = z.object({
  n: z.number().int(),
  title: z.string(),
  body: z.string().describe("on-screen content — concise, story-led, no jargon"),
  notes: z.string().describe("speaker notes / voiceover for this slide"),
  visual: z.string().describe("what to show — chart, screenshot, diagram idea"),
});
export type Slide = z.infer<typeof SlideSchema>;

export const DeckSchema = z.object({
  title: z.string(),
  slides: z.array(SlideSchema).min(6).max(14),
});
export type DeckContent = z.infer<typeof DeckSchema>;

export interface DesignRequest {
  funder: string;
  archetype: FunderArchetype;
  /** extractedText from an uploaded current deck / brand asset, to stay on-brand. */
  reference?: string;
}

export interface DesignedDeck {
  deck: DeckContent;
  messaging: MessagingResult;
  ledger: BudgetLedger;
}

const DECK_STRUCTURE =
  "Cover · Problem (fixed-income distribution) · Solution (stablecoin in, structured fixed income out) · " +
  "Product (Term Deals, Flexible Yield, Fixed Yield) · Customer & distribution wedge · Why now & market wedge · " +
  "Competition & moat (beyond Treasury wrappers) · Built & deployed (evidence: screenshot + Arbiscan) · " +
  "Business model & 18-month roadmap · Team · Raise ($750K), milestones, close.";

export async function designDeck(req: DesignRequest, ledger = new BudgetLedger()): Promise<DesignedDeck> {
  const context = loadPironContext();
  const { object: deck } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "high", label: `deck-${req.archetype}` },
    schema: DeckSchema,
    ledger,
    system:
      "You are Bulaveur Capital's deck designer for Piron Finance. Design a creative, story-led pitch deck that wins the raise. " +
      "Lead with the person and the problem; keep tech (ERC-4626, etc.) to the execution slide. Ground EVERY claim in the Piron " +
      "knowledgebase — never invent traction, terms, or team. Obey the messaging guardrails (no hype, no APY claims on testnet, " +
      "never imply instant liquidity). Each slide: a tight on-screen body, speaker notes, and a visual idea.",
    prompt:
      `Funder: ${req.funder}\nAngle: ${ARCHETYPE_ANGLE[req.archetype]}\nSuggested structure: ${DECK_STRUCTURE}\n` +
      (req.reference ? `\nStay consistent with the team's current deck / brand:\n${req.reference}\n` : "") +
      `\n--- Piron knowledgebase (ground truth) ---\n${context}`,
  });
  const allText = deck.slides.map((s) => `${s.title} ${s.body} ${s.notes}`).join(" ");
  return { deck, messaging: checkMessaging(allText), ledger };
}
