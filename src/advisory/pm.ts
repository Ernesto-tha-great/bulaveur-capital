import { z } from "zod";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { getMarketSnapshot, formatSnapshot } from "../tools/data/fred";
import { fetchPironState, formatPironState } from "./piron-client";
import { buildResearchDigest } from "./research-digest";

/**
 * Bulaveur *is* Piron's portfolio manager. It reads the research desks' output
 * (actual country T-bill yields, tenors, credit views), the fund-management
 * playbook, and Piron's product model, then constructs an **instrument-level**
 * book across the three products: which country's paper, what tenor, what yield,
 * how much, when, in which pool. Not sleeve percentages — positions.
 * Internal advisory, not published investment advice.
 */
const KB = join(dirname(fileURLToPath(import.meta.url)), "..", "knowledge", "piron");
const PLAYBOOK = readFileSync(join(KB, "fund-management-playbook.md"), "utf8");
const PRODUCTS = readFileSync(join(KB, "products.md"), "utf8");

export const PositionSchema = z.object({
  instrument: z.string().describe("specific instrument, e.g. 'Nigeria 364-day OMO bill', 'US 13-week T-bill', 'Egypt 91-day T-bill'"),
  country: z.string().describe("issuer country / ISO name"),
  type: z.enum(["sovereign_bill", "sovereign_bond", "money_market", "corporate_paper", "trade_receivable", "cash", "other"]),
  tenorDays: z.number().int().describe("instrument tenor in days"),
  indicativeYieldPct: z.number().nullable().describe("indicative annualized yield from the research; null if unknown"),
  sizePct: z.number().describe("size as % of THIS product's investable capital (positions + reserve sum to ~100)"),
  sizeNote: z.string().nullable().describe("$ notional if the pool snapshot gives NAV, else null"),
  timing: z.string().describe("deploy now / ladder over N weeks / at next auction"),
  almTier: z.string().nullable().describe("for Fixed Yield only: the lock tier this funds, e.g. '90d tier'; else null"),
  basedOn: z.string().nullable().describe("the research subject grounding this, e.g. 'Nigeria', or null if from the rates backdrop"),
  rationale: z.string().describe("why this instrument, citing the yield/tenor/credit view from the research"),
});

export const ProductPlanSchema = z.object({
  product: z.enum(["Flexible Yield", "Fixed Yield", "Term Deals"]).describe("consumer product name (Stable Yield / Locked / Single Asset)"),
  mandate: z.string().describe("one line: posture for this product right now"),
  reserveTargetPct: z.number().describe("reserve / near-cash target as % (per playbook)"),
  walDays: z.number().nullable().describe("target weighted-average life in days (Flexible/Fixed); null for Term Deals"),
  positions: z.array(PositionSchema).describe("the concrete book for this product"),
  liquidityCheck: z.string().describe("reserves post-trade + withdrawal-queue read"),
  concentrationCheck: z.string().describe("issuer / non-sovereign / country limits vs the playbook caps"),
  risks: z.array(z.string()).min(1),
});

export const AllocationPlanSchema = z.object({
  thesis: z.string().describe("top-down macro / rates / credit thesis driving this book (2-4 sentences)"),
  marketView: z.string().describe("which markets are favored vs avoided right now and why, citing the research"),
  products: z.array(ProductPlanSchema).min(1),
  crossPortfolioNotes: z.string().describe("platform priority + cross-pool liquidity posture"),
});
export type AllocationPlan = z.infer<typeof AllocationPlanSchema>;
export type ProductPlan = z.infer<typeof ProductPlanSchema>;
export type Position = z.infer<typeof PositionSchema>;

export interface PMResult {
  plan: AllocationPlan;
  poolStateText: string;
  researchSubjects: string[];
  costUsd: number;
}

export async function adviseAllocation(manualSnapshot?: string, ledger = new BudgetLedger(0.6)): Promise<PMResult> {
  const [state, digest, em, us] = await Promise.all([
    fetchPironState(),
    buildResearchDigest(),
    getMarketSnapshot("EM"),
    getMarketSnapshot("US"),
  ]);
  const poolStateText = formatPironState(state, manualSnapshot);
  const backdrop = `EM aggregate spreads:\n${formatSnapshot(em) || "(none — run pnpm sync:data)"}\n\nUS rates anchor:\n${formatSnapshot(us) || "(none)"}`;

  const { object } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "high", label: "pm-allocate" },
    schema: AllocationPlanSchema,
    ledger,
    system:
      "You are Bulaveur Capital's portfolio manager running Piron Finance's book — an EM short-duration fixed-income desk. " +
      "Construct a CONCRETE, instrument-level allocation across Piron's three products. For each product name specific instruments " +
      "(country + tenor + type, e.g. 'Egypt 91-day T-bill'), give an indicative yield taken from the RESEARCH, size each position as % " +
      "of that product's capital, set timing/laddering, and for Fixed Yield map each position to the lock tier it funds (ALM). " +
      "Ground every position in the research digest or the rates backdrop and cite the specific yield/tenor/credit view — never invent a yield. " +
      "STRICTLY obey the playbook: construction bands, reserve targets, WAL limits (<120d target, <180d hard for Flexible Yield), " +
      "issuer 20% / non-sovereign 10% / country 20% concentration caps, ALM (never fund short liabilities with long assets), and platform priority. " +
      "Preserve liquidity first: if reserves are tight or research is thin for a market, hold cash and say so. Positions + reserve within a product sum to ~100%. " +
      "This is internal advisory, not published investment advice.",
    prompt:
      `--- Piron products ---\n${PRODUCTS}\n\n` +
      `--- Fund Management Playbook ---\n${PLAYBOOK}\n\n` +
      `--- Research digest (build the book from these actual yields/tenors/views) ---\n${digest.text}\n\n` +
      `--- Rates backdrop ---\n${backdrop}\n\n` +
      `--- Current pool state ---\n${poolStateText}\n\n` +
      `Construct the instrument-level allocation now. Favor markets where the research shows attractive short-tenor yield with acceptable credit; ` +
      `avoid markets the research flags. Where you lack a research-backed yield, keep the position in near-cash / DM T-bills.`,
  });

  const subjects = [...new Set(digest.reports.map((r) => r.subject))];
  return { plan: object, poolStateText, researchSubjects: subjects, costUsd: ledger.totalUsd };
}

export function formatAllocationPlan(p: AllocationPlan): string {
  const products = p.products
    .map((pr) => {
      const rows = pr.positions
        .map(
          (pos) =>
            `- ${pos.instrument} — ${pos.sizePct}%${pos.indicativeYieldPct != null ? ` @ ~${pos.indicativeYieldPct}%` : ""}` +
            ` · ${pos.tenorDays}d${pos.almTier ? ` · ${pos.almTier}` : ""} · ${pos.timing}\n    ${pos.rationale}`,
        )
        .join("\n");
      return (
        `### ${pr.product}\n${pr.mandate}\nReserve target: ${pr.reserveTargetPct}%` +
        `${pr.walDays != null ? ` · WAL target: ${pr.walDays}d` : ""}\n${rows || "- (hold cash — no research-backed positions)"}\n` +
        `Liquidity: ${pr.liquidityCheck}\nConcentration: ${pr.concentrationCheck}\nRisks: ${pr.risks.join("; ")}`
      );
    })
    .join("\n\n");
  return [
    `Piron Allocation — PM book`,
    `Thesis: ${p.thesis}`,
    `Market view: ${p.marketView}`,
    products,
    `Cross-portfolio: ${p.crossPortfolioNotes}`,
  ].join("\n\n");
}
