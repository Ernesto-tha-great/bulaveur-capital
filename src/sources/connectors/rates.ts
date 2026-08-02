import type { Source, SearchResult } from "../types";
import { getJson } from "../http";

/**
 * Sovereign interest-rate data from IMF International Financial Statistics via the
 * free DBnomics API — real, standardized official series (policy rate, Treasury-bill
 * rate, money-market rate, government-bond yield, lending rate) per country. Every
 * value is DATE-STAMPED: IFS is monthly and can lag current auctions, so the report
 * treats older prints as historical context rather than a live level. This is the
 * primary-data layer that turns "cannot size" into a real rate to reason from.
 */

// Detectable country name / adjective -> ISO2 (IMF area code). Covers the FI desk
// universe plus the majors an EM report is likely to reference.
const COUNTRIES: { iso: string; name: string; keys: string[] }[] = [
  { iso: "US", name: "United States", keys: ["united states", "u.s.", "american treasury", "us treasury"] },
  { iso: "NG", name: "Nigeria", keys: ["nigeria", "nigerian"] },
  { iso: "ZA", name: "South Africa", keys: ["south africa", "south african"] },
  { iso: "EG", name: "Egypt", keys: ["egypt", "egyptian"] },
  { iso: "KE", name: "Kenya", keys: ["kenya", "kenyan"] },
  { iso: "GH", name: "Ghana", keys: ["ghana", "ghanaian"] },
  { iso: "CI", name: "Côte d'Ivoire", keys: ["cote d'ivoire", "côte d'ivoire", "ivory coast", "ivorian"] },
  { iso: "MA", name: "Morocco", keys: ["morocco", "moroccan"] },
  { iso: "BR", name: "Brazil", keys: ["brazil", "brazilian"] },
  { iso: "MX", name: "Mexico", keys: ["mexico", "mexican"] },
  { iso: "CO", name: "Colombia", keys: ["colombia", "colombian"] },
  { iso: "PE", name: "Peru", keys: ["peru", "peruvian"] },
  { iso: "CL", name: "Chile", keys: ["chile", "chilean"] },
  { iso: "DO", name: "Dominican Republic", keys: ["dominican republic", "dominican"] },
  { iso: "TR", name: "Türkiye", keys: ["turkiye", "türkiye", "turkey", "turkish"] },
  { iso: "PL", name: "Poland", keys: ["poland", "polish"] },
  { iso: "RO", name: "Romania", keys: ["romania", "romanian"] },
  { iso: "HU", name: "Hungary", keys: ["hungary", "hungarian"] },
  { iso: "IN", name: "India", keys: ["india", "indian"] },
  { iso: "ID", name: "Indonesia", keys: ["indonesia", "indonesian"] },
  { iso: "VN", name: "Vietnam", keys: ["vietnam", "vietnamese"] },
  { iso: "PH", name: "Philippines", keys: ["philippines", "philippine", "filipino"] },
  { iso: "SA", name: "Saudi Arabia", keys: ["saudi arabia", "saudi"] },
  { iso: "AE", name: "United Arab Emirates", keys: ["united arab emirates", "u.a.e", "uae", "emirati"] },
];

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

function detectCountry(query: string): { iso: string; name: string } | null {
  const q = query.toLowerCase();
  // Prefer the longest key match so "south africa" beats a stray "africa".
  let best: { iso: string; name: string; len: number } | null = null;
  for (const c of COUNTRIES) {
    for (const k of c.keys) {
      if (q.includes(k) && (!best || k.length > best.len)) best = { iso: c.iso, name: c.name, len: k.length };
    }
  }
  return best ? { iso: best.iso, name: best.name } : null;
}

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
    const rows = await fetchRates(c.iso);
    if (rows.length === 0) return [];
    const latest = rows.map((r) => r.period).sort().at(-1);
    const snippet =
      `${c.name} official interest-rate series (IMF International Financial Statistics via DBnomics; ` +
      `monthly official data — each value is as-of the stated month and MAY LAG current auctions): ` +
      rows.map((r) => `${r.label} ${r.value}% (as of ${r.period})`).join("; ") +
      `. Use these as official level/context; confirm the latest with current auction results.`;
    return [
      {
        title: `${c.name} — official policy & market interest rates (IMF IFS)`,
        url: `https://db.nomics.world/IMF/IFS?tab=list&q=${encodeURIComponent(c.name + " interest rate")}`,
        snippet,
        source: "sovereign-rates",
        sourceClass: "macro",
        publishedAt: latest ? `${latest}-01` : undefined,
        score: 6,
      },
    ];
  },
};
