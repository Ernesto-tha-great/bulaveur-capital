import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { searchSources, fetchUrl } from "../sources/registry";
import type { Finding } from "./worker";

/**
 * Equity alt-data signal. Beyond the financials, the desk wants the read from
 * uncommon signals: what management/insiders/notable figures are saying and the
 * TONE of it (word choice, confidence, caution), what it implies for earnings and
 * estimate revisions, and the relationships that matter. This scans recent
 * statements/news and produces a QUANTIFIED sentiment signal for the coming quant
 * desk, plus the real underlying statements as grounded findings.
 */
const StatementSchema = z.object({
  speaker: z.string().describe("who said it — exec, insider, analyst, or a notable figure (e.g. a major shareholder)"),
  gist: z.string().describe("short quote or faithful paraphrase"),
  stance: z.enum(["bullish", "neutral", "bearish"]),
  readThrough: z.string().describe("what the wording implies for the stock / earnings"),
  sourceIndex: z.number().int(),
});

export const EquitySignalSchema = z.object({
  sentimentScore: z.number().describe("net sentiment from -100 (very bearish) to +100 (very bullish)"),
  sentimentLabel: z.enum(["bullish", "neutral", "bearish", "mixed"]),
  momentum: z.string().describe("narrative/positioning momentum read in 1-2 sentences"),
  estimateRevisionRisk: z.enum(["up", "flat", "down"]).describe("likely direction of near-term estimate revisions"),
  statements: z.array(StatementSchema).max(8),
  catalysts: z.array(z.string()).describe("near-term events that could move the stock"),
  relationshipSignals: z.array(z.string()).describe("relevant relationships — key customers/suppliers, insider/major-holder moves, partnerships"),
});
export type EquitySignal = z.infer<typeof EquitySignalSchema>;

export interface EquitySignalResult {
  signal: EquitySignal;
  findings: Finding[];
}

export async function analyzeEquitySignals(subject: string, ledger: BudgetLedger): Promise<EquitySignalResult | null> {
  const queries = [
    `${subject} CEO management statement outlook guidance`,
    `${subject} analyst rating sentiment estimate revision`,
    `${subject} chairman founder major shareholder insider comment`,
  ];
  const searches = await Promise.all(queries.map((q) => searchSources(q, { classes: ["news", "sentiment", "web", "reference"], perSourceLimit: 4 })));
  const seen = new Set<string>();
  const results = searches.flat().filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true))).slice(0, 8);
  if (results.length === 0) return null;

  const reads = await Promise.allSettled(results.slice(0, 6).map(async (r) => ({ r, text: await fetchUrl(r.url, 6000) })));
  const read = reads.flatMap((s) => (s.status === "fulfilled" && s.value.text.length > 150 ? [s.value] : []));
  // Fall back to snippets if nothing fetched, so we still get a signal.
  const corpusItems = read.length > 0 ? read.map((x) => ({ url: x.r.url, title: x.r.title, text: x.text })) : results.slice(0, 6).map((r) => ({ url: r.url, title: r.title, text: r.snippet ?? "" }));
  const corpus = corpusItems.map((c, i) => `[${i}] ${c.title} (${c.url})\n${c.text}`).join("\n\n---\n\n");

  try {
    const { object } = await routedGenerateObject({
      task: { capability: "reasoning", complexity: "high", label: "equity-signals" },
      schema: EquitySignalSchema,
      ledger,
      timeoutMs: 150_000,
      system:
        "You are an equity alt-data analyst. From the sources, read the SENTIMENT and tone of what management, insiders, notable " +
        "figures and analysts are saying about the company — pay attention to word choice, confidence vs caution, and shifts. Produce a " +
        "quantified sentiment score (-100..100), a label, the near-term estimate-revision direction, the most telling statements (each tied " +
        "to a sourceIndex), catalysts, and relationship signals (key customers/suppliers, insider or major-holder moves). Ground every statement " +
        "in the sources — never invent a quote. If evidence is thin, say so via a neutral score and few statements.",
      prompt: `Company: ${subject}\n\nSources:\n${corpus.slice(0, 26_000)}`,
    });

    const findings: Finding[] = object.statements
      .map((s): Finding | null => {
        const src = corpusItems[s.sourceIndex];
        if (!src) return null;
        return {
          objective: "sentiment-signals",
          claim: `${s.speaker} (${s.stance}): ${s.gist} — read-through: ${s.readThrough}`,
          sourceUrl: src.url,
          sourceTitle: src.title,
          sourceClass: "sentiment" as const,
        };
      })
      .filter((f): f is Finding => f !== null);

    return { signal: object, findings };
  } catch {
    return null;
  }
}
