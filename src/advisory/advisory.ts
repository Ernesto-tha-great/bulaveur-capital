import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { getMarketSnapshot, formatSnapshot } from "../tools/data/fred";

/**
 * Treasury advisory — Bulaveur acting as Piron's in-house financial institution.
 * Reserves / allocation / treasury guidance, grounded in the SAME market data the
 * EM fixed-income desks already produce (MarketObservation via FRED), so advice
 * ties back to the research we built rather than floating free. Internal advisory,
 * not published investment advice.
 */
export const AllocationSchema = z.object({
  summary: z.string(),
  targets: z
    .array(
      z.object({
        sleeve: z.string().describe("e.g. 'operating cash', 'short T-bills', 'EM sovereign', 'Piron Flexible Yield'"),
        pct: z.number().min(0).max(100),
        rationale: z.string().describe("must reference the market backdrop or the liquidity need"),
      }),
    )
    .min(2),
  liquidityNote: z.string().describe("how much stays instantly available and why"),
  risks: z.array(z.string()).min(1),
});
export type Allocation = z.infer<typeof AllocationSchema>;

export type AdvisoryTopic = "reserves" | "allocation" | "treasury";

export interface AdvisoryRequest {
  topic: AdvisoryTopic;
  /** Treasury context: size, current allocation, liquidity needs, horizon. */
  situation: string;
}

export interface AdvisoryResult {
  topic: AdvisoryTopic;
  allocation: Allocation;
  dataContext: string;
  ledger: BudgetLedger;
}

export async function adviseTreasury(req: AdvisoryRequest, ledger = new BudgetLedger()): Promise<AdvisoryResult> {
  const [em, us] = await Promise.all([getMarketSnapshot("EM"), getMarketSnapshot("US")]);
  const dataContext =
    `EM aggregate spreads:\n${formatSnapshot(em) || "(none — run pnpm sync:data)"}\n\n` +
    `US anchor:\n${formatSnapshot(us) || "(none — run pnpm sync:data)"}`;

  const { object: allocation } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "high", label: `advisory-${req.topic}` },
    schema: AllocationSchema,
    ledger,
    system:
      "You are Bulaveur Capital's treasury advisor to Piron Finance — its in-house financial institution. " +
      "Give sober reserves/allocation guidance: preserve liquidity for operations first, match duration to needs, diversify, " +
      "and use the current market backdrop. Target percentages should sum to about 100. Cite the market data. " +
      "Never guarantee returns; always flag risks. This is internal advisory, not published investment advice.",
    prompt: `Topic: ${req.topic}\nSituation: ${req.situation}\n\nMarket backdrop (from Bulaveur's EM desks):\n${dataContext}`,
  });

  return { topic: req.topic, allocation, dataContext, ledger };
}

/** Render an allocation as a readable advisory note body. */
export function formatAdvisory(a: Allocation): string {
  return [
    a.summary,
    "Targets:",
    ...a.targets.map((t) => `- ${t.sleeve}: ${t.pct}% — ${t.rationale}`),
    `Liquidity: ${a.liquidityNote}`,
    `Risks: ${a.risks.join("; ")}`,
  ].join("\n");
}
