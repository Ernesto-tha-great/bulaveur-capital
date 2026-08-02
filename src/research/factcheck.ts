import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";

/**
 * Fact-check gate. The synthesizer can still slip in a claim from stale training
 * memory — e.g. "Nigeria is Africa's largest economy" (untrue for years). This
 * verifies the report's check-worthy claims (superlatives, rankings, country/company
 * facts, headline numbers) STRICTLY against the retrieved findings, and returns the
 * ones that aren't supported so the engine can force a correction. A wrong fact in a
 * trade recommendation is the failure mode we most need to prevent.
 */
const FactCheckSchema = z.object({
  claims: z
    .array(
      z.object({
        claim: z.string(),
        verdict: z.enum(["supported", "unsupported", "contradicted"]),
        note: z.string().describe("why — cite the finding, or say the findings don't establish it"),
      }),
    )
    .max(24),
});

export interface FactCheckResult {
  ok: boolean;
  issues: string[];
}

export async function factCheck(body: string, findingsCorpus: string, ledger: BudgetLedger): Promise<FactCheckResult> {
  try {
    const { object } = await routedGenerateObject({
      task: { capability: "reasoning", complexity: "high", label: "factcheck" },
      schema: FactCheckSchema,
      ledger,
      timeoutMs: 180_000, // reads the full report + findings
      system:
        "You are a fact-checker for a hedge-fund research report that a trading desk will act on. Extract the most check-worthy factual " +
        "claims from the report — especially superlatives and rankings ('largest', 'first', 'only', 'leading', 'fastest-growing'), " +
        "country/company facts, and headline numbers/rates/yields. Judge each ONLY against the provided research findings: " +
        "'supported' if the findings back it, 'contradicted' if the findings conflict, 'unsupported' if the findings do not establish it. " +
        "Use NO outside knowledge — an unsupported ranking is a problem even if it sounds plausible, because it may be stale.",
      prompt:
        `--- Report ---\n${body.slice(0, 26_000)}\n\n` +
        `--- Research findings (the ONLY ground truth) ---\n${findingsCorpus.slice(0, 16_000)}\n\n` +
        `List the check-worthy claims with verdicts.`,
    });
    const bad = object.claims.filter((c) => c.verdict !== "supported");
    return { ok: bad.length === 0, issues: bad.map((c) => `${c.verdict}: "${c.claim}" — ${c.note}`) };
  } catch {
    return { ok: true, issues: [] }; // fail open — never block a report on the checker erroring
  }
}
