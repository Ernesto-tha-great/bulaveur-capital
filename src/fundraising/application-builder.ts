import { BudgetLedger, routedGenerateText } from "../core/models/model-router";
import { loadPironContext } from "./context";
import { checkMessaging, type MessagingResult } from "./messaging";
import { ARCHETYPE_ANGLE, type FunderArchetype } from "./storyteller";
import type { FormField } from "./intake";

/**
 * The multi-team application builder. For each form field it drafts a tailored,
 * jargon-free answer grounded ONLY in the Piron knowledgebase (copywriting +
 * product-truth), then the messaging guardrail (the critic) checks it. The result
 * is a per-field answer map plus a joined document — ready for human approval.
 */
export interface FieldAnswer {
  field: string;
  answer: string;
  messaging: MessagingResult;
}

export interface BuiltApplication {
  answers: FieldAnswer[];
  /** Joined, human-readable document of every field + answer. */
  content: string;
  /** Fields whose draft tripped the hype guardrail — surface to the reviewer. */
  flagged: string[];
  ledger: BudgetLedger;
}

export interface BuildRequest {
  funder: string;
  archetype: FunderArchetype;
  fields: FormField[];
  priorities?: string;
  /** Optional funder profile (from funder-research) to tailor the answers. */
  funderContext?: string;
}

export async function buildApplication(req: BuildRequest, ledger = new BudgetLedger()): Promise<BuiltApplication> {
  const context = loadPironContext();
  const answers: FieldAnswer[] = [];

  for (const field of req.fields) {
    const { text } = await routedGenerateText({
      task: { capability: "draft", complexity: "medium", label: `apply-${field.type}` },
      ledger,
      system:
        "You are Bulaveur Capital's fundraising desk answering a grant/investment form for Piron Finance. " +
        "Answer THIS field only, tailored to the funder, grounded ONLY in the Piron knowledgebase — never invent traction, terms, or team. " +
        "Storytelling over jargon; obey the messaging guardrails (no hype words, no APY claims, never imply instant liquidity, keep ERC-4626/TVL out of the hook). " +
        "Respect the field's length limit. Return only the answer text.",
      prompt:
        `Funder: ${req.funder}\nAngle: ${ARCHETYPE_ANGLE[req.archetype]}\n` +
        (req.priorities ? `Funder priorities: ${req.priorities}\n` : "") +
        (req.funderContext ? `\n--- Funder profile (tailor to this) ---\n${req.funderContext}\n` : "") +
        `\nField: ${field.label}${field.limit ? ` (limit: ${field.limit})` : ""}` +
        `${field.hint ? `\nWhat they want: ${field.hint}` : ""}\n\n--- Piron knowledgebase (ground truth) ---\n${context}`,
    });
    answers.push({ field: field.label, answer: text.trim(), messaging: checkMessaging(text) });
  }

  const content = answers.map((a) => `### ${a.field}\n${a.answer}`).join("\n\n");
  const flagged = answers.filter((a) => !a.messaging.ok).map((a) => a.field);
  return { answers, content, flagged, ledger };
}
