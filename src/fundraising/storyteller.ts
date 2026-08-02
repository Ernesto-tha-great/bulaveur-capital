import { BudgetLedger, routedGenerateText } from "../core/models/model-router";
import { loadPironContext } from "./context";
import { checkMessaging, type MessagingResult } from "./messaging";

/**
 * The storytelling / copywriting agent. Turns the Piron knowledgebase into
 * jargon-free, consumer-grade fundraising copy, tailored to the funder's
 * archetype, grounded only in real facts, and self-checked against the messaging
 * guardrail. This is the "sell Piron without gibberish" team.
 */
export type FunderArchetype = "ecosystem_grant" | "rwa_fund" | "category_vc" | "angel";

/** The angle each funder type responds to (from the fundraising playbook). */
export const ARCHETYPE_ANGLE: Record<FunderArchetype, string> = {
  ecosystem_grant:
    "Lead with what Piron builds on and for their ecosystem: deployed on their chain, users it brings, infra it contributes, milestones on their mainnet. Concrete, evidence-first, a modest milestone-tied ask.",
  rwa_fund:
    "Lead with the distribution thesis and real-world-credit edge: the access problem, the cross-border book, the EM fixed-income moat, regulatory posture, and the path to revenue.",
  category_vc:
    "Lead with a category-defining wedge and why-now: stablecoins solved how money moves, not what it earns; Piron is the fixed-income layer; the team spans regulation + product + crypto infra + EM credit. Big vision, honest traction, a market wedge — not a vanity TAM.",
  angel:
    "Lead with founder story + momentum: what is live, who is using it, and the next milestone this check unlocks.",
};

export interface DraftRequest {
  funder: string;
  archetype: FunderArchetype;
  /** What to write — e.g. "a 250-word pitch narrative", "the 'why now' grant answer". */
  ask: string;
  /** Optional length limit, e.g. "150 words", "500 characters". */
  limit?: string;
  /** Optional funder profile (from funder-research) to tailor the copy. */
  funderContext?: string;
}

export interface Draft {
  text: string;
  messaging: MessagingResult;
  ledger: BudgetLedger;
}

export async function draftFundraisingCopy(req: DraftRequest, ledger = new BudgetLedger()): Promise<Draft> {
  const context = loadPironContext();
  const { text } = await routedGenerateText({
    task: { capability: "draft", complexity: "medium", label: `fundraise-${req.archetype}` },
    ledger,
    system:
      "You are Bulaveur Capital's fundraising copywriter for Piron Finance. " +
      "Storytelling sells a startup; jargon kills it. Lead with the person and the problem, then Piron as the answer. " +
      "Ground EVERY claim in the provided Piron knowledgebase — never invent traction, terms, or team. " +
      "Obey the messaging guardrails: no hype words, no APY claims (Piron is on testnet), never imply instant liquidity " +
      "for real-world credit, and keep tech jargon (e.g. ERC-4626, TVL) out of the hook. " +
      "Sober, specific, human, consumer-grade prose.",
    prompt:
      `Funder: ${req.funder}\nAngle: ${ARCHETYPE_ANGLE[req.archetype]}\n` +
      (req.limit ? `Limit: ${req.limit}\n` : "") +
      (req.funderContext ? `\n--- Funder profile (tailor to this) ---\n${req.funderContext}\n` : "") +
      `\nWrite: ${req.ask}\n\n--- Piron knowledgebase (ground truth) ---\n${context}`,
  });
  return { text, messaging: checkMessaging(text), ledger };
}
