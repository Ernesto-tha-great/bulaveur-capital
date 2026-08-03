import { BudgetLedger } from "../core/models/model-router";
import { checkFabrication } from "../agents/fabrication";
import { logger } from "../core/logger";
import { resolveProfile, type ReportProfile } from "./profiles";
import { planResearch } from "./planner";
import { runObjective, type Finding } from "./worker";
import { synthesize, extractSection } from "./synthesize";
import { critique } from "./critic";
import { factCheck } from "./factcheck";
import { extractCharts, type ChartSpec } from "./charts";
import { analyzeEquitySignals, type EquitySignal } from "./sentiment";
import { sourceImages, type ReportImage } from "./images";
import { makeTeaser } from "./teaser";

export interface DeepResearchResult {
  profile: ReportProfile;
  subject: string;
  title: string;
  bodyMarkdown: string;
  executiveSummary: string;
  teaser: string;
  tweet: string;
  findings: Finding[];
  charts: ChartSpec[];
  images: ReportImage[];
  signal?: EquitySignal;
  fabricationFlags: string[];
  costUsd: number;
}

/** Run async fns with bounded concurrency. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += limit) {
    out.push(...(await Promise.all(items.slice(i, i + limit).map(fn))));
  }
  return out;
}

/**
 * The deep-research engine: plan → parallel objective workers (search → read →
 * extract cited findings) → synthesize a full cited report → editor critique +
 * one bounded revision → teaser. Grounded in the free source layer.
 */
export async function deepResearch(subject: string, profileKey?: string, budgetUsd = 1.5): Promise<DeepResearchResult> {
  const ledger = new BudgetLedger(budgetUsd);
  const profile = resolveProfile(profileKey);
  logger.info({ subject, profile: profile.kind }, "research.start");

  const plan = await planResearch(subject, profile, ledger);
  const findings = (await mapLimit(plan.objectives, 3, (o) => runObjective(o, ledger))).flat();

  // Equity alt-data: quantified sentiment / positioning signal from statements + news.
  let signal: EquitySignal | undefined;
  if (profile.kind === "equity") {
    const s = await analyzeEquitySignals(subject, ledger);
    if (s) {
      signal = s.signal;
      findings.push(...s.findings);
    }
  }

  logger.info({ objectives: plan.objectives.length, findings: findings.length, signal: !!signal }, "research.findings");
  if (findings.length === 0) throw new Error(`No findings — the source layer returned nothing usable for "${subject}".`);

  const findingsCorpus = findings.map((f) => `${f.claim} ${f.value ?? ""}`).join(" ");
  let body = await synthesize(subject, plan.reportTitle, profile, findings, ledger);

  // Editor + fact-checker run together; their notes fold into ONE bounded revision.
  // The fact-checker is the guard against stale-memory claims (e.g. wrong "largest
  // economy" rankings) that would poison a trade recommendation.
  const [crit, fc] = await Promise.all([
    critique(body, profile.sections, ledger),
    factCheck(body, findingsCorpus, ledger),
  ]);
  const notes = [
    ...(crit.ok ? [] : crit.issues),
    ...crit.missing.map((m) => `missing/empty section: ${m}`),
    ...fc.issues.map((i) => `fact-check: ${i}`),
  ];
  if (notes.length > 0) {
    logger.info({ issues: crit.issues.length, missing: crit.missing.length, factIssues: fc.issues.length }, "research.revising");
    body = await synthesize(subject, plan.reportTitle, profile, findings, ledger, notes.join("; "));
  }

  // Fabrication guard: numbers in the report should trace to the findings corpus.
  const bodyForCheck = body.replace(/\[\d+(?:\s*,\s*\d+)*\]/g, " ");
  const fab = checkFabrication(bodyForCheck, findingsCorpus);

  const executiveSummary = extractSection(body, "Executive Summary") ?? body.slice(0, 800);
  const [t, charts, images] = await Promise.all([
    makeTeaser(plan.reportTitle, executiveSummary, ledger),
    extractCharts(findings, ledger),
    sourceImages(subject, findings),
  ]);

  logger.info({ costUsd: ledger.totalUsd.toFixed(4), flags: fab.flagged.length, charts: charts.length, images: images.length }, "research.done");
  return {
    profile,
    subject,
    title: plan.reportTitle,
    bodyMarkdown: body,
    executiveSummary,
    teaser: t.abstract,
    tweet: t.tweet,
    findings,
    charts,
    images,
    signal,
    fabricationFlags: fab.flagged,
    costUsd: ledger.totalUsd,
  };
}
