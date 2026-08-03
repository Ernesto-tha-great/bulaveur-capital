import type { Source, SearchResult } from "../types";
import { getJson, SEC_UA } from "../http";

/**
 * SEC company financials from the XBRL "company facts" API (free, UA required).
 * Real reported line items — revenue, net income, assets, equity, EPS — for US
 * filers, so the equity desk grounds its financials/valuation in filed numbers
 * rather than commentary. Non-US names simply return nothing.
 */
interface TickerRow { cik_str: number; ticker: string; title: string }
let tickerMap: Promise<TickerRow[]> | null = null;

function loadTickers(): Promise<TickerRow[]> {
  if (!tickerMap) {
    tickerMap = getJson<Record<string, TickerRow>>("https://www.sec.gov/files/company_tickers.json", {
      headers: { "user-agent": SEC_UA },
      timeoutMs: 20_000,
    })
      .then((obj) => Object.values(obj))
      .catch(() => []);
  }
  return tickerMap;
}

async function resolveCik(query: string): Promise<TickerRow | null> {
  const rows = await loadTickers();
  if (rows.length === 0) return null;
  const q = query.toLowerCase();
  // 1) explicit ticker token (e.g. "AAPL")
  const tokens = query.match(/\b[A-Z]{1,5}\b/g) ?? [];
  for (const t of tokens) {
    const hit = rows.find((r) => r.ticker === t);
    if (hit) return hit;
  }
  // 2) longest company title contained in the query
  let best: { row: TickerRow; len: number } | null = null;
  for (const r of rows) {
    const title = r.title.toLowerCase();
    if (title.length >= 4 && q.includes(title) && (!best || title.length > best.len)) best = { row: r, len: title.length };
  }
  return best?.row ?? null;
}

const CONCEPTS: { tags: string[]; label: string; per?: boolean }[] = [
  { tags: ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet"], label: "revenue" },
  { tags: ["GrossProfit"], label: "gross profit" },
  { tags: ["OperatingIncomeLoss"], label: "operating income" },
  { tags: ["NetIncomeLoss"], label: "net income" },
  { tags: ["Assets"], label: "total assets" },
  { tags: ["Liabilities"], label: "total liabilities" },
  { tags: ["StockholdersEquity"], label: "equity" },
  { tags: ["EarningsPerShareDiluted"], label: "diluted EPS", per: true },
];

interface ConceptResp { units?: Record<string, { end?: string; val?: number; form?: string; fy?: number; fp?: string }[]> }

function humanUsd(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(2)}bn`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(1)}m`;
  return `$${v.toLocaleString()}`;
}

async function fetchConcept(cik: string, tags: string[], label: string, per?: boolean): Promise<string | null> {
  for (const tag of tags) {
    try {
      const data = await getJson<ConceptResp>(
        `https://data.sec.gov/api/xbrl/companyconcept/CIK${cik}/us-gaap/${tag}.json`,
        { headers: { "user-agent": SEC_UA }, timeoutMs: 15_000 },
      );
      const units = data.units ? Object.values(data.units)[0] : undefined;
      if (!units || units.length === 0) continue;
      const annual = units.filter((u) => u.form === "10-K" && typeof u.val === "number" && u.end);
      const pool = annual.length > 0 ? annual : units.filter((u) => typeof u.val === "number" && u.end);
      const latest = pool.sort((a, b) => (a.end! < b.end! ? 1 : -1))[0];
      if (!latest || typeof latest.val !== "number") continue;
      const val = per ? `$${latest.val.toFixed(2)}` : humanUsd(latest.val);
      return `${label} ${val} (${latest.fy ?? latest.end})`;
    } catch {
      /* try next tag */
    }
  }
  return null;
}

export const secFinancials: Source = {
  id: "sec-financials",
  name: "SEC company financials (XBRL)",
  classes: ["fundamentals", "filings"],
  async search(query: string): Promise<SearchResult[]> {
    const row = await resolveCik(query);
    if (!row) return [];
    const cik = String(row.cik_str).padStart(10, "0");
    const parts = (await Promise.all(CONCEPTS.map((c) => fetchConcept(cik, c.tags, c.label, c.per)))).filter(
      (p): p is string => p !== null,
    );
    if (parts.length === 0) return [];
    return [
      {
        title: `${row.title} (${row.ticker}) — reported financials (SEC XBRL)`,
        url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${cik}&type=10-K`,
        snippet: `${row.title} latest filed financials (SEC XBRL, annual where available): ${parts.join("; ")}.`,
        source: "sec-financials",
        sourceClass: "fundamentals",
        score: 6,
      },
    ];
  },
};
