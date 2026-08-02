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
  objectives: z.array(ObjectiveSchema).min(3).max(8),
});
export type Plan = z.infer<typeof PlanSchema>;

export async function planResearch(topic: string, profile: ReportProfile, ledger: BudgetLedger): Promise<Plan> {
  const { object } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "high", label: "research-plan" },
    schema: PlanSchema,
    ledger,
    system:
      `You are the lead analyst planning a ${profile.label} for a hedge fund. Decompose the topic into 4–7 focused ` +
      `research objectives that together produce a comprehensive, cited report. ${profile.objectiveHints} ` +
      `For each objective: a precise question, 1–3 concrete search queries that include the subject name, and the relevant ` +
      `source classes chosen from: ${ALL_CLASSES.join(", ")}. Be specific to the subject — no generic filler.`,
    prompt: `Topic: ${topic}\n\nProduce the research plan (a report title and the objectives).`,
  });
  return object;
}
