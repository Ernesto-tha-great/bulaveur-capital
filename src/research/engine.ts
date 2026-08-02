import { BudgetLedger } from "../core/models/model-router";
import { checkFabrication } from "../agents/fabrication";
import { logger } from "../core/logger";
import { resolveProfile, type ReportProfile } from "./profiles";
import { planResearch } from "./planner";
import { runObjective, type Finding } from "./worker";
import { buildCitations, synthesize, extractSection } from "./synthesize";
import { critique } from "./critic";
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
export async function deepResearch(subject: string, profileKey?: string, budgetUsd = 1.0): Promise<DeepResearchResult> {
  const ledger = new BudgetLedger(budgetUsd);
  const profile = resolveProfile(profileKey);
  logger.info({ subject, profile: profile.kind }, "research.start");

  const plan = await planResearch(subject, profile, ledger);
  const findings = (await mapLimit(plan.objectives, 3, (o) => runObjective(o, ledger))).flat();
  logger.info({ objectives: plan.objectives.length, findings: findings.length }, "research.findings");
  if (findings.length === 0) throw new Error(`No findings — the source layer returned nothing usable for "${subject}".`);

  const { citations, byUrl } = buildCitations(findings);
  let body = await synthesize(subject, plan.reportTitle, profile, findings, citations, byUrl, ledger);

  const crit = await critique(body, profile.sections, ledger);
  if (!crit.ok && (crit.issues.length > 0 || crit.missing.length > 0)) {
    const notes = [...crit.issues, ...crit.missing.map((m) => `missing/empty section: ${m}`)].join("; ");
    logger.info({ issues: crit.issues.length, missing: crit.missing.length }, "research.revising");
    body = await synthesize(subject, plan.reportTitle, profile, findings, citations, byUrl, ledger, notes);
  }

  // Fabrication guard: numbers in the report should trace to the findings corpus.
  // Strip [n] citation markers first so they aren't mistaken for unverified numbers.
  const findingsCorpus = findings.map((f) => `${f.claim} ${f.value ?? ""}`).join(" ");
  const bodyForCheck = body.replace(/\[\d+(?:\s*,\s*\d+)*\]/g, " ");
  const fab = checkFabrication(bodyForCheck, findingsCorpus);

  const executiveSummary = extractSection(body, "Executive Summary") ?? body.slice(0, 800);
  const t = await makeTeaser(plan.reportTitle, executiveSummary, ledger);

  logger.info({ costUsd: ledger.totalUsd.toFixed(4), flags: fab.flagged.length }, "research.done");
  return {
    profile,
    subject,
    title: plan.reportTitle,
    bodyMarkdown: body,
    executiveSummary,
    teaser: t.abstract,
    tweet: t.tweet,
    findings,
    fabricationFlags: fab.flagged,
    costUsd: ledger.totalUsd,
  };
}
