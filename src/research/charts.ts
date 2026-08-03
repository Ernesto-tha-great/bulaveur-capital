import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import type { Finding } from "./worker";

/**
 * Chart extraction. Pulls chart-ready numeric series STRICTLY from the findings —
 * a rate/yield curve, a financial trend, a cross-country comparison — so the reader
 * can render real exhibits (SVG) rather than a wall of text. Grounded only: values
 * must appear in the findings; if no coherent series exists, none are drawn. Never
 * interpolate or invent.
 */
export const ChartSpecSchema = z.object({
  title: z.string(),
  type: z.enum(["bar", "line"]),
  unit: z.string().nullable().describe("axis unit, e.g. '%', '$bn', 'x'"),
  source: z.string().nullable().describe("short grounding note, e.g. 'IMF IFS' or the finding it came from"),
  series: z
    .array(z.object({ label: z.string(), value: z.number() }))
    .min(3)
    .max(12)
    .describe("ordered points; every value must come from the findings"),
});
export type ChartSpec = z.infer<typeof ChartSpecSchema>;

const ChartsSchema = z.object({ charts: z.array(ChartSpecSchema).max(5) });

export async function extractCharts(findings: Finding[], ledger: BudgetLedger): Promise<ChartSpec[]> {
  const findingsText = findings
    .map((f) => `- ${f.claim}${f.value ? ` — ${f.value}` : ""}`)
    .join("\n")
    .slice(0, 16_000);
  try {
    const { object } = await routedGenerateObject({
      task: { capability: "extraction", complexity: "medium", label: "charts" },
      schema: ChartsSchema,
      ledger,
      timeoutMs: 120_000,
      system:
        "You build chart-ready data series for a research report, using ONLY numbers that appear in the findings. " +
        "Good exhibits: a yield/rate curve (x = tenor, y = %), a financial trend (x = period, y = value), a cross-country " +
        "comparison (x = country, y = rate/yield), or a share/mix progression. Each series needs at least 3 points and every " +
        "value MUST be present in the findings — never invent, interpolate, or estimate. Parse a clean number from strings like " +
        "'26.5%' or '$51.96 billion' (→ 51.96, unit '$bn'). Order points sensibly (ascending tenor, chronological period). " +
        "Return up to 5 of the most decision-relevant exhibits; if the findings contain no coherent numeric series, return an empty array.",
      prompt: `Findings:\n${findingsText}\n\nExtract the chart exhibits.`,
    });
    // Guard: drop any degenerate series (all-equal or single distinct value adds no signal).
    return object.charts.filter((c) => new Set(c.series.map((p) => p.value)).size >= 2);
  } catch {
    return [];
  }
}
