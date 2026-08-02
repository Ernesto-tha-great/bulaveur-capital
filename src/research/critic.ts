import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";

const CritiqueSchema = z.object({
  ok: z.boolean(),
  issues: z.array(z.string()).describe("specific problems: thin sections, uncited claims, contradictions, hype"),
  missing: z.array(z.string()).describe("required sections that are absent or empty"),
});
export type Critique = z.infer<typeof CritiqueSchema>;

/** Editor pass: coverage, citation density, unsupported numbers, contradictions, hype. */
export async function critique(report: string, sections: string[], ledger: BudgetLedger): Promise<Critique> {
  const { object } = await routedGenerateObject({
    task: { capability: "judge", complexity: "high", label: "research-critic" },
    schema: CritiqueSchema,
    ledger,
    timeoutMs: 180_000, // reviews the full-length report
    system:
      "You are the editor of a hedge-fund research desk. Review the report for: section coverage; DEPTH and SPECIFICITY " +
      "(real numbers — rates by tenor, yields, financial line items — not vague statements); a clear, actionable trade " +
      "recommendation; internal contradictions; unsupported or generic claims; and hype. Flag any section that reads like it " +
      "'just googled the subject' without hard data. Be strict and specific. Return ok=true only if it is genuinely decision-useful.",
    prompt: `Required sections: ${sections.join(", ")}\n\nReport:\n${report.slice(0, 48_000)}`,
  });
  return object;
}
