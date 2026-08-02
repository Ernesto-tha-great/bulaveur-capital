import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { searchSources, fetchUrl, type SearchResult } from "../sources/registry";
import { logger } from "../core/logger";
import type { Objective } from "./planner";

export interface Finding {
  objective: string;
  claim: string;
  value?: string;
  sourceUrl: string;
  sourceTitle?: string;
  sourceClass?: string;
}

const FindingsSchema = z.object({
  findings: z
    .array(z.object({ claim: z.string(), value: z.string().optional(), sourceIndex: z.number().int() }))
    .max(36),
});

/** Read the top result URLs into clean text (bounded, failure-tolerant). */
async function readSources(results: SearchResult[], max: number): Promise<{ result: SearchResult; text: string }[]> {
  const settled = await Promise.allSettled(
    results.slice(0, max).map(async (r) => ({ result: r, text: await fetchUrl(r.url, 9000) })),
  );
  return settled.flatMap((s) => (s.status === "fulfilled" && s.value.text.length > 200 ? [s.value] : []));
}

/**
 * One objective: cast a wide net (all connectors — the planner's classes are a
 * hint, not a hard filter, so a non-US subject still gets news/reference), read
 * the top fetchable sources and extract grounded findings, and ALWAYS supplement
 * with headline/snippet findings so the objective is never empty when results exist.
 */
export async function runObjective(objective: Objective, ledger: BudgetLedger): Promise<Finding[]> {
  // The planner's classes bias ranking, but we search broadly for coverage.
  const searches = await Promise.all(
    objective.queries.slice(0, 3).map((q) => searchSources(q, { perSourceLimit: 4 })),
  );
  const seen = new Set<string>();
  const results = searches.flat().filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true))).slice(0, 12);
  if (results.length === 0) return [];

  const findings: Finding[] = [];
  const covered = new Set<string>();

  // 1. Read + extract the top fetchable sources (depth).
  const read = await readSources(results, 7);
  if (read.length > 0) {
    const corpus = read.map((r, i) => `[${i}] ${r.result.title} (${r.result.url})\n${r.text}`).join("\n\n---\n\n");
    try {
      const { object } = await routedGenerateObject({
        task: { capability: "extraction", complexity: "medium", label: `extract-${objective.id}` },
        schema: FindingsSchema,
        ledger,
        system:
          "Extract concrete, citable findings that answer the question, using ONLY the numbered sources. Each finding is a " +
          "factual claim, an optional numeric value, and the sourceIndex it came from. Capture HARD DATA precisely: rates/yields " +
          "by tenor (e.g. '91-day T-bill stop rate: 21.5%'), auction stop rates and bid-to-cover, bond and sukuk yields, policy rate, " +
          "inflation, FX levels/reserves, issuance sizes and dates; for companies capture financial line items (revenue, margins, EPS, " +
          "debt, cash) with the exact figure and period. Prefer specific numbers, dates, tenors and names over vague statements. Never invent.",
        prompt: `Question: ${objective.question}\n\nSources:\n${corpus.slice(0, 30_000)}`,
      });
      for (const f of object.findings) {
        const src = read[f.sourceIndex];
        if (!src) continue;
        findings.push({
          objective: objective.id,
          claim: f.claim,
          value: f.value,
          sourceUrl: src.result.url,
          sourceTitle: src.result.title,
          sourceClass: src.result.sourceClass,
        });
        covered.add(src.result.url);
      }
    } catch (e) {
      logger.warn({ objective: objective.id, err: String(e) }, "objective.extract.fail");
    }
  }

  // 2. Supplement with headline/snippet findings from top results (breadth) — so
  //    recent-news and unfetchable sources still contribute, and we never return 0.
  for (const r of results.slice(0, 6)) {
    if (covered.has(r.url)) continue;
    const claim = r.snippet && r.snippet.length > 15 ? `${r.title} — ${r.snippet}` : r.title;
    findings.push({ objective: objective.id, claim, sourceUrl: r.url, sourceTitle: r.title, sourceClass: r.sourceClass });
  }
  return findings;
}
