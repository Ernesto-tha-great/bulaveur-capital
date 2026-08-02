import { deepResearch } from "../research/engine";
import { storeResearchReport } from "../research/store";
import { logger } from "../core/logger";
import { EQUITY_WATCHLIST, FI_REGIONS } from "./registry";

/** Equity desk — a full deep-dive report on one name. */
export async function runEquityDeepDive(name: string, region?: string) {
  const result = await deepResearch(name, "equity");
  return storeResearchReport(result, region);
}

/** Fixed-income desk — a full sovereign/credit deep-dive for one region. */
export async function runSovereignDeepDive(subject: string, region?: string) {
  const result = await deepResearch(subject, "fixed_income");
  return storeResearchReport(result, region);
}

/** Sweep the whole equity watchlist (failure-tolerant). Returns report ids. */
export async function sweepEquityDesk(): Promise<string[]> {
  const ids: string[] = [];
  for (const e of EQUITY_WATCHLIST) {
    try {
      const r = await runEquityDeepDive(e.name, e.region);
      ids.push(r.id);
    } catch (err) {
      logger.warn({ name: e.name, err: String(err) }, "equity-desk.name.fail");
    }
  }
  logger.info({ reports: ids.length, of: EQUITY_WATCHLIST.length }, "equity-desk.sweep.done");
  return ids;
}

/** Sweep the fixed-income regions (failure-tolerant). Returns report ids. */
export async function sweepFixedIncomeDesk(): Promise<string[]> {
  const ids: string[] = [];
  for (const f of FI_REGIONS) {
    try {
      const r = await runSovereignDeepDive(f.subject, f.region);
      ids.push(r.id);
    } catch (err) {
      logger.warn({ region: f.region, err: String(err) }, "fi-desk.region.fail");
    }
  }
  logger.info({ reports: ids.length, of: FI_REGIONS.length }, "fi-desk.sweep.done");
  return ids;
}
