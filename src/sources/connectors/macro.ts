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
