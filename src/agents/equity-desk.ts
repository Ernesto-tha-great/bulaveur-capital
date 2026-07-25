import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { getEquityFundamentals, formatFundamentals } from "../tools/data/sec-facts";

/**
 * The global equity desk. Reads a single name from its filed fundamentals and
 * produces a sober equity view with ranked ideas — and, crucially, each idea's
 * **cross-asset read-through** (what it signals for FX, rates, a supplier, or a
 * country), which is the alpha the opportunity team turns into a trade. Grounded
 * only in the data; analysis runs on the cheap T1 tier (guards are free).
 * US-listed for now (SEC fundamentals); extends per exchange like the FI desks.
 */
export const EquityIdeaSchema = z.object({
  title: z.string(),
  action: z.enum(["buy", "sell", "hold", "watch"]),
  instrument: z.string().describe("the equity or expression, e.g. 'AAPL', 'long AAPL / short sector'"),
  thesis: z.string().describe("2-3 sentences; cite the fundamentals"),
  readThrough: z.string().describe("cross-asset read-through: what this signals for FX / rates / a supplier / a country"),
  conviction: z.number().int().min(1).max(5),
  actionability: z.number().int().min(1).max(5),
  shareability: z.number().int().min(1).max(5),
  horizon: z.string(),
});
export type EquityIdea = z.infer<typeof EquityIdeaSchema>;

export const EquityReadSchema = z.object({
  summary: z.string(),
  valuationView: z.string(),
  catalysts: z.array(z.string()).min(1),
  risks: z.array(z.string()).min(1),
  ideas: z.array(EquityIdeaSchema).min(1).max(5),
});
export type EquityRead = z.infer<typeof EquityReadSchema>;

export interface EquityDeskResult {
  ticker: string;
  entity: string;
  read: EquityRead;
  dataContext: string;
  ledger: BudgetLedger;
}

export async function runEquityDesk(ticker: string, ledger = new BudgetLedger()): Promise<EquityDeskResult> {
  const facts = await getEquityFundamentals(ticker);
  if (!facts) throw new Error(`No SEC data for "${ticker}" (US-listed only for now). Ensure SEC_USER_AGENT is set.`);
  const dataContext = `Company: ${facts.entity} (${ticker.toUpperCase()}, CIK ${facts.cik}).\nFundamentals:\n${formatFundamentals(facts.fundamentals)}`;

  const { object: read } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "medium", label: `equity-desk-${ticker}` },
    schema: EquityReadSchema,
    ledger,
    system:
      "You are Bulaveur Capital's global equity analyst. From the fundamentals ONLY, give a sober equity read: a valuation " +
      "view, catalysts, risks, and 2-4 ranked ideas. For EACH idea include the cross-asset read-through — what it signals for " +
      "FX, rates, a supplier, or a country — since that is the alpha the opportunity team wants. Cite the numbers; never invent. " +
      "Score actionability and shareability 1-5. No hype, no price targets you can't support.",
    prompt: `Data:\n${dataContext}\n\nGive the equity desk read with ranked ideas and read-throughs.`,
  });

  return { ticker: ticker.toUpperCase(), entity: facts.entity, read, dataContext, ledger };
}

export function rankEquityIdeas(ideas: EquityIdea[]): EquityIdea[] {
  const score = (i: EquityIdea) => i.actionability * i.shareability * 100 + i.conviction;
  return [...ideas].sort((a, b) => score(b) - score(a));
}

export function formatEquityNote(r: EquityDeskResult): string {
  const ideas = rankEquityIdeas(r.read.ideas)
    .map(
      (i, n) =>
        `${n + 1}. ${i.action.toUpperCase()} ${i.instrument} — ${i.title} ` +
        `(conviction ${i.conviction}/5 · actionable ${i.actionability}/5 · shareable ${i.shareability}/5, ${i.horizon})\n` +
        `   ${i.thesis}\n   Read-through: ${i.readThrough}`,
    )
    .join("\n\n");
  return [
    `${r.entity} (${r.ticker}) — Global Equity Desk`,
    r.read.summary,
    `Valuation: ${r.read.valuationView}`,
    `Catalysts: ${r.read.catalysts.join("; ")}`,
    `Risks: ${r.read.risks.join("; ")}`,
    `Ideas (ranked):\n${ideas}`,
  ].join("\n\n");
}
