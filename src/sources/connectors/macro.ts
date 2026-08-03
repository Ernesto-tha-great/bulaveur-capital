import type { Source, SearchResult } from "../types";
import { getJson } from "../http";
import { detectCountry } from "../countries";

/**
 * Country macro fundamentals from the World Bank Open Data API (free, no key).
 * Inflation, GDP growth, government debt, reserves, current account — the macro
 * backdrop a sovereign/FI report needs, each with its data year. Complements the
 * sovereign-rates connector (rates) with the real-economy picture.
 */
const INDICATORS: { code: string; label: string; unit: string }[] = [
  { code: "FP.CPI.TOTL.ZG", label: "inflation (CPI)", unit: "% y/y" },
  { code: "NY.GDP.MKTP.KD.ZG", label: "real GDP growth", unit: "%" },
  { code: "NY.GDP.MKTP.CD", label: "GDP", unit: "US$" },
  { code: "GC.DOD.TOTL.GD.ZS", label: "govt debt", unit: "% of GDP" },
  { code: "BN.CAB.XOKA.GD.ZS", label: "current account", unit: "% of GDP" },
  { code: "FI.RES.TOTL.MO", label: "reserves", unit: "months of imports" },
];

interface Row { label: string; value: string; year: string }
const cache = new Map<string, Row[]>();

function human(code: string, v: number, unit: string): string {
  if (code === "NY.GDP.MKTP.CD") {
    return v >= 1e12 ? `$${(v / 1e12).toFixed(2)}trn` : `$${(v / 1e9).toFixed(1)}bn`;
  }
  return `${Math.round(v * 100) / 100}${unit === "%" || unit.startsWith("%") ? unit : ` ${unit}`}`;
}

async function fetchOne(iso: string, code: string, label: string, unit: string): Promise<Row | null> {
  try {
    const data = await getJson<[unknown, { date?: string; value?: number | null }[]] | unknown>(
      `https://api.worldbank.org/v2/country/${iso}/indicator/${code}?format=json&mrv=1`,
      { timeoutMs: 15_000 },
    );
    const arr = Array.isArray(data) ? (data as [unknown, { date?: string; value?: number | null }[]])[1] : null;
    const obs = arr?.find((o) => typeof o.value === "number");
    if (!obs || typeof obs.value !== "number") return null;
    return { label, value: human(code, obs.value, unit), year: obs.date ?? "" };
  } catch {
    return null;
  }
}

async function fetchMacro(iso: string): Promise<Row[]> {
  const c = cache.get(iso);
  if (c) return c;
  const rows = (await Promise.all(INDICATORS.map((i) => fetchOne(iso, i.code, i.label, i.unit)))).filter(
    (r): r is Row => r !== null,
  );
  cache.set(iso, rows);
  return rows;
}

/**
 * FRED (Federal Reserve Economic Data) series search — 800k+ US & international
 * macro/markets series with their latest observation. Broad, authoritative, free
 * (needs FRED_API_KEY).
 */
interface FredSeries { id: string; title: string; units_short?: string; frequency_short?: string; observation_end?: string }
interface FredObs { observations?: { date: string; value: string }[] }

async function fredLatest(id: string, key: string): Promise<string | null> {
  try {
    const d = await getJson<FredObs>(
      `https://api.stlouisfed.org/fred/series/observations?series_id=${id}&api_key=${key}&file_type=json&sort_order=desc&limit=1`,
      { timeoutMs: 12_000 },
    );
    const o = d.observations?.[0];
    return o && o.value !== "." ? `${o.value} (${o.date})` : null;
  } catch {
    return null;
  }
}

export const fredSearch: Source = {
  id: "fred",
  name: "FRED (St. Louis Fed)",
  classes: ["macro", "markets"],
  requiresKey: true,
  available: () => !!process.env.FRED_API_KEY,
  async search(query: string): Promise<SearchResult[]> {
    const key = process.env.FRED_API_KEY;
    if (!key) return [];
    try {
      const data = await getJson<{ seriess?: FredSeries[] }>(
        `https://api.stlouisfed.org/fred/series/search?search_text=${encodeURIComponent(query)}&api_key=${key}&file_type=json&limit=4&order_by=popularity&sort_order=desc`,
        { timeoutMs: 12_000 },
      );
      const series = (data.seriess ?? []).slice(0, 3);
      const withVals = await Promise.all(
        series.map(async (s) => ({ s, latest: await fredLatest(s.id, key) })),
      );
      return withVals
        .filter((x) => x.latest)
        .map(({ s, latest }) => ({
          title: `${s.title} (FRED: ${s.id})`,
          url: `https://fred.stlouisfed.org/series/${s.id}`,
          snippet: `${s.title} — latest ${latest}${s.units_short ? ` ${s.units_short}` : ""}${s.frequency_short ? `, ${s.frequency_short}` : ""} (FRED series ${s.id}).`,
          source: "fred",
          sourceClass: "macro" as const,
          publishedAt: s.observation_end,
          score: 4,
        }));
    } catch {
      return [];
    }
  },
};

export const worldBank: Source = {
  id: "world-bank",
  name: "World Bank Open Data",
  classes: ["macro"],
  async search(query: string): Promise<SearchResult[]> {
    const country = detectCountry(query);
    if (!country) return [];
    const rows = await fetchMacro(country.iso);
    if (rows.length === 0) return [];
    const latest = rows.map((r) => r.year).sort().at(-1);
    const snippet =
      `${country.name} macro fundamentals (World Bank; each value is as-of its data year): ` +
      rows.map((r) => `${r.label} ${r.value} (${r.year})`).join("; ") + ".";
    return [
      {
        title: `${country.name} — macro fundamentals (World Bank)`,
        url: `https://data.worldbank.org/country/${country.iso}`,
        snippet,
        source: "world-bank",
        sourceClass: "macro",
        publishedAt: latest ? `${latest}-12-31` : undefined,
        score: 4,
      },
    ];
  },
};
