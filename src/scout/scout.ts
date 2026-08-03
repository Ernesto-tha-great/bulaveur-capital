import { z } from "zod";
import { prisma } from "../core/db";
import { logger } from "../core/logger";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";
import { mapLimitSettled } from "../lib/concurrency";
import { deepResearch } from "../research/engine";
import { storeResearchReport } from "../research/store";
import { harvestSignals } from "./harvest";

/**
 * The dynamic scout: sweep the sources, decide what's most material to research
 * RIGHT NOW, record the radar, then dispatch a bounded number of full reports on
 * its own picks. This is how coverage becomes self-directed instead of a fixed list.
 */
const PROFILES = ["fixed_income", "equity", "sector", "deep_research", "regional_fi"] as const;

const CandidatesSchema = z.object({
  candidates: z
    .array(
      z.object({
        subject: z.string().describe("specific report subject, e.g. 'Ghana sovereign', 'Geregu Power Plc', 'Egypt T-bills'"),
        region: z.string().nullable(),
        profile: z.enum(PROFILES),
        headline: z.string().describe("what is moving, in one line"),
        rationale: z.string().describe("why it's material for a short-duration EM fixed-income / equity desk"),
        score: z.number().describe("materiality + urgency, 1-100"),
      }),
    )
    .max(14),
});

export interface ScoutResult {
  harvested: number;
  candidates: number;
  selected: number;
  reported: number;
  costUsd: number;
}

/** Normalise a subject for dedupe (lowercase alnum). */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export async function runScout(opts: { dispatch?: boolean; quota?: number; minScore?: number } = {}): Promise<ScoutResult> {
  const { dispatch = true, quota = 3, minScore = 62 } = opts;
  const ledger = new BudgetLedger(1.5);

  const signals = await harvestSignals();
  if (signals.length === 0) return { harvested: 0, candidates: 0, selected: 0, reported: 0, costUsd: 0 };

  const corpus = signals
    .map((s, i) => `[${i}] ${s.title} — ${s.snippet ?? ""}${s.publishedAt ? ` (${s.publishedAt.slice(0, 10)})` : ""}`)
    .join("\n")
    .slice(0, 16_000);

  const { object } = await routedGenerateObject({
    task: { capability: "reasoning", complexity: "high", label: "scout-select" },
    schema: CandidatesSchema,
    ledger,
    timeoutMs: 150_000,
    system:
      "You are the scouting desk for an EM short-duration fixed-income fund with an equity sleeve. From these live signals, identify the " +
      "most MATERIAL, time-sensitive subjects worth commissioning a full research report on NOW — prioritise rate moves, auctions, rating " +
      "actions, FX stress, credit events, IMF/programme news, and standout single-name earnings. Be specific (name the country / instrument / " +
      "company). Choose the report profile per subject. Score by materiality + urgency for a trading desk. Avoid vague or evergreen topics.",
    prompt: `Signals:\n${corpus}\n\nList the candidate research subjects.`,
  });

  // Record the radar (all candidates as 'watch').
  const candidates = object.candidates.filter((c) => c.subject.trim().length > 2);
  const created = await Promise.all(
    candidates.map((c) =>
      prisma.scoutSignal.create({
        data: {
          subject: c.subject.trim(),
          region: c.region,
          profile: c.profile,
          headline: c.headline,
          rationale: c.rationale,
          score: Math.round(c.score),
          status: "watch",
        },
      }),
    ),
  );

  if (!dispatch) {
    return { harvested: signals.length, candidates: created.length, selected: 0, reported: 0, costUsd: ledger.totalUsd };
  }

  // Dedupe against reports already produced in the last 24h.
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const recent = await prisma.researchReport.findMany({ where: { createdAt: { gte: since } }, select: { subject: true } });
  const recentNorms = new Set(recent.map((r) => norm(r.subject)));

  const picks = created
    .filter((s) => s.score >= minScore && !recentNorms.has(norm(s.subject)))
    .sort((a, b) => b.score - a.score)
    .slice(0, quota);

  // Mark selected, then dispatch full reports (bounded concurrency).
  await prisma.scoutSignal.updateMany({ where: { id: { in: picks.map((p) => p.id) } }, data: { status: "selected" } });

  const outcomes = await mapLimitSettled(picks, 2, async (pick) => {
    const result = await deepResearch(pick.subject, pick.profile);
    const report = await storeResearchReport(result, pick.region ?? undefined);
    await prisma.scoutSignal.update({ where: { id: pick.id }, data: { status: "reported", reportId: report.id } });
    return report.id;
  });
  const reported = outcomes.filter(Boolean).length;

  logger.info(
    { harvested: signals.length, candidates: created.length, selected: picks.length, reported, costUsd: ledger.totalUsd.toFixed(4) },
    "scout.run.done",
  );
  return { harvested: signals.length, candidates: created.length, selected: picks.length, reported, costUsd: ledger.totalUsd };
}
