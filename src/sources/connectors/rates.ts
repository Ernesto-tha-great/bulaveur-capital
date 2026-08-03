import type { Source, SearchResult } from "../types";
import { getJson } from "../http";
import { detectCountry } from "../countries";
import { getCachedCurve } from "../../frontier/bond-curves";

/**
 * Sovereign interest-rate data from IMF International Financial Statistics via the
 * free DBnomics API — real, standardized official series (policy rate, Treasury-bill
 * rate, money-market rate, government-bond yield, lending rate) per country. Every
 * value is DATE-STAMPED: IFS is monthly and can lag current auctions, so the report
 * treats older prints as historical context rather than a live level. This is the
 * primary-data layer that turns "cannot size" into a real rate to reason from.
 */

const INDICATORS: Record<string, string> = {
  FPOLM_PA: "policy rate",
  FITB_PA: "Treasury-bill rate",
  FIMM_PA: "money-market rate",
  FIGB_PA: "government-bond yield",
  FILR_PA: "bank lending rate",
};

interface RateRow {
  label: string;
  value: number;
  period: string;
}

const cache = new Map<string, RateRow[]>(); // iso -> rows, for the life of the process

interface DbnomicsDoc {
  series_code?: string;
  period?: string[];
  value?: (number | string | null)[];
}

async function fetchOne(iso: string, code: string, label: string): Promise<RateRow | null> {
  try {
    const data = await getJson<{ series?: { docs?: DbnomicsDoc[] } }>(
      `https://api.db.nomics.world/v22/series/IMF/IFS/M.${iso}.${code}?observations=1`,
      { timeoutMs: 15_000 },
    );
    const doc = data.series?.docs?.[0];
    if (!doc?.period || !doc.value) return null;
    let last: RateRow | null = null;
    for (let i = 0; i < doc.value.length; i++) {
      const v = doc.value[i];
      if (typeof v === "number" && Number.isFinite(v)) last = { label, value: Math.round(v * 100) / 100, period: doc.period[i] ?? "" };
    }
    return last;
  } catch {
    return null;
  }
}

async function fetchRates(iso: string): Promise<RateRow[]> {
  const cached = cache.get(iso);
  if (cached) return cached;
  const rows = (await Promise.all(Object.entries(INDICATORS).map(([code, label]) => fetchOne(iso, code, label)))).filter(
    (r): r is RateRow => r !== null,
  );
  cache.set(iso, rows);
  return rows;
}

export const sovereignRates: Source = {
  id: "sovereign-rates",
  name: "Sovereign rates (IMF IFS / DBnomics)",
  classes: ["macro", "markets"],
  async search(query: string): Promise<SearchResult[]> {
    const c = detectCountry(query);
    if (!c) return [];
    const [rows, curve] = await Promise.all([fetchRates(c.iso), getCachedCurve(c.iso).catch(() => null)]);
    const out: SearchResult[] = [];

    // Current, by-tenor government bond curve (rendered from worldgovernmentbonds).
    if (curve && curve.points.length >= 2) {
      const cb = curve.centralBankRate != null ? ` Central bank rate ${curve.centralBankRate}%.` : "";
      out.push({
        title: `${c.name} — current government-bond yield curve`,
        url: `https://www.worldgovernmentbonds.com/country/${curve.country.toLowerCase().replace(/[^a-z]+/g, "-")}/`,
        snippet:
          `${c.name} government-bond yield curve (current, as of ${curve.asOf}): ` +
          curve.points.map((p) => `${p.tenor} ${p.yieldPct}%`).join(", ") + `.${cb}`,
        source: "sovereign-rates",
        sourceClass: "markets",
        publishedAt: curve.asOf,
        score: 8,
      });
    }

    // Official policy/T-bill/money-market series (IMF IFS) — broad, but can lag.
    if (rows.length > 0) {
      const latest = rows.map((r) => r.period).sort().at(-1);
      out.push({
        title: `${c.name} — official policy & market interest rates (IMF IFS)`,
        url: `https://db.nomics.world/IMF/IFS?tab=list&q=${encodeURIComponent(c.name + " interest rate")}`,
        snippet:
          `${c.name} official interest-rate series (IMF International Financial Statistics via DBnomics; ` +
          `monthly official data — each value is as-of the stated month and MAY LAG current auctions): ` +
          rows.map((r) => `${r.label} ${r.value}% (as of ${r.period})`).join("; ") +
          `. Use these as official level/context; confirm the latest with current auction results.`,
        source: "sovereign-rates",
        sourceClass: "macro",
        publishedAt: latest ? `${latest}-01` : undefined,
        score: 6,
      });
    }
    return out;
  },
};
