import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { ALL_CLASSES } from "../sources/registry";
import type { ReportProfile } from "./profiles";

/** The planner decomposes a topic into focused, searchable research objectives. */
export const ObjectiveSchema = z.object({
  id: z.string().describe("short slug, e.g. 'financials'"),
  title: z.string(),
  question: z.string().describe("the precise question this objective must answer"),
  classes: z.array(z.string()).describe("source classes to search (from the allowed list)"),
  queries: z.array(z.string()).min(1).max(3).describe("concrete web-search queries incl. the subject name"),
});
export type Objective = z.infer<typeof ObjectiveSchema>;

export const PlanSchema = z.object({
  reportTitle: z.string(),
  objectives: z.array(ObjectiveSchema).min(5).max(9),
});
export type Plan = z.infer<typeof PlanSchema>;

export async function planResearch(topic: string, profile: ReportProfile, ledger: BudgetLedger): Promise<Plan> {
  const { object } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "high", label: "research-plan" },
    schema: PlanSchema,
    ledger,
    system:
      `You are the lead analyst planning a ${profile.label} for a hedge fund. Decompose the topic into 6–9 focused, ` +
      `NON-overlapping research objectives that together produce a decision-useful, alpha-oriented report. ${profile.objectiveHints}\n\n` +
      `Queries must be SPECIFIC and target PRIMARY, data-bearing sources — not vague ("<country> economy"). Examples of good queries:\n` +
      `• fixed income: "<country> treasury bill auction stop rate 91 182 364 day", "<country> DMO FGN bond auction result yield", ` +
      `"<country> central bank monetary policy rate decision", "<country> sukuk issuance", "<country> commercial paper rate", "<country> eurobond yield".\n` +
      `• equity: "<company> Q_ results revenue net income", "<company> income statement balance sheet", "<company> annual report filing", ` +
      `"<company> analyst estimates guidance", "<company> valuation P/E EV/EBITDA peers".\n` +
      `Always include at least one objective explicitly about relative value / the trade recommendation. For each objective give a precise ` +
      `question, 1–3 concrete queries including the subject name, and source classes from: ${ALL_CLASSES.join(", ")}.`,
    prompt: `Topic: ${topic}\n\nProduce the research plan (a report title and the objectives).`,
  });
  return object;
}
