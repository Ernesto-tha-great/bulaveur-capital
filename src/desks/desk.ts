import { deepResearch } from "../research/engine";
import { storeResearchReport } from "../research/store";
import { logger } from "../core/logger";
import { mapLimitSettled } from "../lib/concurrency";
import { EQUITY_WATCHLIST, FI_REGIONS, FI_REGION_REPORTS, type FiRegionReport } from "./registry";

/** How many deep-dives run at once within one desk sweep. */
const SWEEP_CONCURRENCY = 3;

export interface DeskReportRef {
  id: string;
  title: string;
  subject: string;
  region?: string;
}

/** Equity desk — a full deep-dive report on one name. */
export async function runEquityDeepDive(name: string, region?: string) {
  const result = await deepResearch(name, "equity");
  return storeResearchReport(result, region);
}

/** Fixed-income desk — a full sovereign / money-market deep-dive for one region. */
export async function runSovereignDeepDive(subject: string, region?: string) {
  const result = await deepResearch(subject, "fixed_income");
  return storeResearchReport(result, region);
}

/** Regional FI alpha — one cross-country report ranking the best trades in a region. */
export async function runRegionalFIAlpha(reg: FiRegionReport) {
  const result = await deepResearch(reg.subject, "regional_fi", 2.5); // wider budget: many countries
  return storeResearchReport(result, reg.name);
}

/** Sweep every region's alpha report in parallel (failure-tolerant). */
export async function sweepRegionalFI(): Promise<DeskReportRef[]> {
  const rows = await mapLimitSettled(FI_REGION_REPORTS, 2, async (reg): Promise<DeskReportRef> => {
    const r = await runRegionalFIAlpha(reg);
    return { id: r.id, title: r.title, subject: r.subject, region: r.region ?? undefined };
  });
  const done = rows.filter((r): r is DeskReportRef => r !== null);
  logger.info({ reports: done.length, of: FI_REGION_REPORTS.length }, "regional-fi.sweep.done");
  return done;
}

/**
 * Sweep the whole equity watchlist in parallel (failure-tolerant). Runs
 * independently of the fixed-income desk — both can run at the same time.
 */
export async function sweepEquityDesk(): Promise<DeskReportRef[]> {
  const rows = await mapLimitSettled(EQUITY_WATCHLIST, SWEEP_CONCURRENCY, async (e): Promise<DeskReportRef> => {
    const r = await runEquityDeepDive(e.name, e.region);
    return { id: r.id, title: r.title, subject: r.subject, region: r.region ?? undefined };
  });
  const done = rows.filter((r): r is DeskReportRef => r !== null);
  logger.info({ reports: done.length, of: EQUITY_WATCHLIST.length }, "equity-desk.sweep.done");
  return done;
}

/**
 * Sweep the fixed-income regions in parallel (failure-tolerant). Runs
 * independently of the equity desk.
 */
export async function sweepFixedIncomeDesk(): Promise<DeskReportRef[]> {
  const rows = await mapLimitSettled(FI_REGIONS, SWEEP_CONCURRENCY, async (f): Promise<DeskReportRef> => {
    const r = await runSovereignDeepDive(f.subject, f.region);
    return { id: r.id, title: r.title, subject: r.subject, region: r.region ?? undefined };
  });
  const done = rows.filter((r): r is DeskReportRef => r !== null);
  logger.info({ reports: done.length, of: FI_REGIONS.length }, "fi-desk.sweep.done");
  return done;
}
