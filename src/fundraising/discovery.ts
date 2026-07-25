import { z } from "zod";
import type { FundingKind } from "@prisma/client";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { prisma } from "../core/db";
import { logger } from "../core/logger";
import { loadPironContext } from "./context";

/**
 * Opportunity discovery — the fundraising analog of the EM desks scouting markets.
 * Proposes a ranked shortlist of funding targets (grants, ecosystem programs, VCs,
 * accelerators) that genuinely fit Piron, grounded in the knowledgebase, each with
 * a fit score and how to approach it. Discovery *proposes*; a human verifies before
 * anything is applied to — candidates land as `scouted` opportunities.
 */
export const CandidateSchema = z.object({
  name: z.string().describe("the program / round / opportunity name"),
  funder: z.string().describe("the organization"),
  kind: z.enum(["grant", "ecosystem", "investment", "accelerator", "angel"]),
  url: z.string().optional(),
  amount: z.string().optional().describe("typical size, if known"),
  fit: z.number().int().min(1).max(5).describe("how well it fits Piron, 1-5"),
  rationale: z.string().describe("why it fits — grounded in what Piron actually is"),
  angle: z.string().describe("how to approach / what to lead with"),
});
export type Candidate = z.infer<typeof CandidateSchema>;

export const DiscoverySchema = z.object({ candidates: z.array(CandidateSchema).min(3).max(12) });

export interface DiscoveryResult {
  candidates: Candidate[];
  ledger: BudgetLedger;
}

export async function discoverOpportunities(focus?: string, ledger = new BudgetLedger()): Promise<DiscoveryResult> {
  const context = loadPironContext(["overview.md", "products.md", "raise.md", "traction-and-tech.md"]);
  const { object } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "medium", label: "opportunity-discovery" },
    schema: DiscoverySchema,
    ledger,
    system:
      "You are Bulaveur Capital's fundraising scout for Piron Finance. Propose a ranked shortlist of REAL, plausible funding " +
      "targets that fit Piron — ecosystem/L2 grant programs (given the Arbitrum deployment), RWA/fintech funds and accelerators, " +
      "and crypto VCs with a real-world-asset thesis. Ground each in what Piron actually is; score fit 1-5 and give the angle. " +
      "Prefer specific, well-known programs over vague ones. Do not fabricate application URLs — omit the url if unsure.",
    prompt: `${focus ? `Focus: ${focus}\n\n` : ""}--- Piron knowledgebase ---\n${context}`,
  });
  return { candidates: object.candidates, ledger };
}

/** Discover and upsert candidates as `scouted` opportunities (dedup by funder+name). */
export async function discoverAndStore(focus?: string, ledger = new BudgetLedger()): Promise<{ created: number; total: number }> {
  const { candidates } = await discoverOpportunities(focus, ledger);
  let created = 0;
  for (const cand of candidates) {
    const exists = await prisma.fundingOpportunity.findFirst({ where: { funder: cand.funder, name: cand.name } });
    if (exists) continue;
    await prisma.fundingOpportunity.create({
      data: {
        name: cand.name,
        funder: cand.funder,
        kind: cand.kind as FundingKind,
        url: cand.url ?? null,
        amount: cand.amount ?? null,
        priorities: cand.angle,
        notes: `Scouted (fit ${cand.fit}/5): ${cand.rationale}`,
        status: "scouted",
      },
    });
    created++;
  }
  logger.info({ discovered: candidates.length, created }, "discovery.done");
  return { created, total: candidates.length };
}
