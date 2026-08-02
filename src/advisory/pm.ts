import { z } from "zod";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { getMarketSnapshot, formatSnapshot } from "../tools/data/fred";
import { fetchPironState, formatPironState } from "./piron-client";

/**
 * The portfolio manager for Piron. Produces a concrete allocation plan per pool that
 * strictly follows the Fund Management Playbook (bands, reserve targets, WAL/issuer/
 * country limits, ALM tenor-matching, platform priority), grounded in live pool state
 * and the market backdrop. Internal advisory — not published investment advice.
 */
const PLAYBOOK = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "..", "knowledge", "piron", "fund-management-playbook.md"),
  "utf8",
);

export const PoolPlanSchema = z.object({
  pool: z.enum(["Stable Yield", "Locked", "Single Asset"]),
  investableSummary: z.string().describe("investable cash above reserve target + current posture"),
  reserveTargetPct: z.number(),
  targets: z
    .array(z.object({ sleeve: z.string(), targetPct: z.number(), rationale: z.string() }))
    .min(1)
    .describe("allocation sleeves with target % (sum ~100), each citing the relevant playbook band"),
  actions: z.array(z.string()).min(1).describe("concrete buys / holds / rebalances"),
  risks: z.array(z.string()).min(1),
});

export const AllocationPlanSchema = z.object({
  summary: z.string(),
  pools: z.array(PoolPlanSchema).min(1),
  crossPortfolioNotes: z.string().describe("platform priority + liquidity posture across pools"),
});
export type AllocationPlan = z.infer<typeof AllocationPlanSchema>;

export interface PMResult {
  plan: AllocationPlan;
  poolStateText: string;
  costUsd: number;
}

export async function adviseAllocation(manualSnapshot?: string, ledger = new BudgetLedger(0.5)): Promise<PMResult> {
  const state = await fetchPironState();
  const poolStateText = formatPironState(state, manualSnapshot);
  const [em, us] = await Promise.all([getMarketSnapshot("EM"), getMarketSnapshot("US")]);
  const backdrop = `EM aggregate spreads:\n${formatSnapshot(em) || "(none — run pnpm sync:data)"}\n\nUS anchor:\n${formatSnapshot(us) || "(none)"}`;

  const { object } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "high", label: "pm-allocate" },
    schema: AllocationPlanSchema,
    ledger,
    system:
      "You are Bulaveur Capital's portfolio manager for Piron Finance. Produce a concrete allocation plan for each relevant " +
      "pool that STRICTLY follows the Fund Management Playbook: construction bands, reserve targets, WAL limits, issuer/country " +
      "limits, ALM tenor-matching, and platform priority. Preserve liquidity first — never breach a limit; if reserves are tight, " +
      "hold cash over yield. Cite the specific playbook bands/limits you apply. Percentages within a pool sum to ~100. This is " +
      "internal advisory, not published investment advice.",
    prompt: `--- Fund Management Playbook ---\n${PLAYBOOK}\n\n--- Pool state ---\n${poolStateText}\n\n--- Market backdrop ---\n${backdrop}\n\nProduce the allocation plan.`,
  });

  return { plan: object, poolStateText, costUsd: ledger.totalUsd };
}

export function formatAllocationPlan(p: AllocationPlan): string {
  const pools = p.pools
    .map(
      (pl) =>
        `### ${pl.pool}\n${pl.investableSummary}\nReserve target: ${pl.reserveTargetPct}%\nTargets:\n` +
        `${pl.targets.map((t) => `- ${t.sleeve}: ${t.targetPct}% — ${t.rationale}`).join("\n")}\n` +
        `Actions:\n${pl.actions.map((a) => `- ${a}`).join("\n")}\nRisks: ${pl.risks.join("; ")}`,
    )
    .join("\n\n");
  return [`Piron Allocation Plan`, p.summary, pools, `Cross-portfolio: ${p.crossPortfolioNotes}`].join("\n\n");
}
