import { getCache } from "../core/cache/cache";
import { logger } from "../core/logger";
import { mapLimitSettled } from "../lib/concurrency";
import { renderExtract, closeBrowser } from "./render";

/**
 * Current government-bond yield curves by tenor from worldgovernmentbonds.com —
 * data that only exists after the page's JS runs, so we render it headless in a
 * daily job and cache the parsed curve. The sovereign-rates connector reads the
 * cache on the hot path (fast), giving reports CURRENT by-tenor yields (incl.
 * frontier markets) instead of only lagged official series.
 */
export interface BondCurve {
  iso: string;
  country: string;
  asOf: string;
  centralBankRate: number | null;
  points: { tenor: string; yieldPct: number }[];
}

const CACHE_TTL = 3 * 24 * 3600; // seconds — refreshed daily, kept 3 days as a buffer
const cacheKey = (iso: string) => `bondcurve:${iso}`;

// Our FI universe → worldgovernmentbonds country slug.
const SLUGS: Record<string, { name: string; slug: string }> = {
  NG: { name: "Nigeria", slug: "nigeria" },
  EG: { name: "Egypt", slug: "egypt" },
  KE: { name: "Kenya", slug: "kenya" },
  GH: { name: "Ghana", slug: "ghana" },
  ZA: { name: "South Africa", slug: "south-africa" },
  MA: { name: "Morocco", slug: "morocco" },
  BR: { name: "Brazil", slug: "brazil" },
  MX: { name: "Mexico", slug: "mexico" },
  CO: { name: "Colombia", slug: "colombia" },
  PE: { name: "Peru", slug: "peru" },
  CL: { name: "Chile", slug: "chile" },
  TR: { name: "Türkiye", slug: "turkey" },
  PL: { name: "Poland", slug: "poland" },
  RO: { name: "Romania", slug: "romania" },
  HU: { name: "Hungary", slug: "hungary" },
  IN: { name: "India", slug: "india" },
  ID: { name: "Indonesia", slug: "indonesia" },
  VN: { name: "Vietnam", slug: "vietnam" },
  PH: { name: "Philippines", slug: "philippines" },
  US: { name: "United States", slug: "united-states" },
};

// `extractCurve` is serialized and executed in the browser page, so it uses DOM
// globals that don't exist in Node. Declare the minimal shape we touch.
declare const document: {
  querySelectorAll(selector: string): ArrayLike<{ textContent: string | null }>;
  body: { textContent: string | null };
};

/** Runs INSIDE the rendered page — parse the yield table + central-bank rate. */
function extractCurve(): { points: { tenor: string; yieldPct: number }[]; cbRate: number | null } {
  const points: { tenor: string; yieldPct: number }[] = [];
  const seen = new Set<string>();
  for (const tr of Array.from(document.querySelectorAll("table tr"))) {
    const txt = (tr.textContent || "").replace(/\s+/g, " ").trim();
    const m = txt.match(/^(\d+)\s+(year|years|month|months)\s+(-?\d+\.\d+)\s*%/i);
    if (!m) continue;
    const num = m[1] as string;
    const unitWord = m[2] as string;
    const valStr = m[3] as string;
    const unit = /mon/i.test(unitWord) ? "M" : "Y";
    const tenor = `${num}${unit}`;
    const val = parseFloat(valStr);
    if (!seen.has(tenor) && Number.isFinite(val)) {
      seen.add(tenor);
      points.push({ tenor, yieldPct: val });
    }
  }
  const body = (document.body.textContent || "").replace(/\s+/g, " ");
  const cb = body.match(/Central Bank Rate\s*:?\s*(-?\d+\.?\d*)\s*%/i);
  return { points, cbRate: cb && cb[1] ? parseFloat(cb[1]) : null };
}

export async function refreshBondCurve(iso: string): Promise<BondCurve | null> {
  const meta = SLUGS[iso];
  if (!meta) return null;
  const data = await renderExtract(`https://www.worldgovernmentbonds.com/country/${meta.slug}/`, extractCurve, {
    waitMs: 3500,
    timeoutMs: 45_000,
  });
  if (!data || data.points.length < 2) return null;
  const curve: BondCurve = {
    iso,
    country: meta.name,
    asOf: new Date().toISOString().slice(0, 10),
    centralBankRate: data.cbRate,
    points: data.points,
  };
  await getCache().set(cacheKey(iso), curve, CACHE_TTL);
  return curve;
}

export async function getCachedCurve(iso: string): Promise<BondCurve | null> {
  return getCache().get<BondCurve>(cacheKey(iso));
}

/** Refresh every covered country's curve (daily job). Sequential to be gentle. */
export async function refreshAllBondCurves(): Promise<number> {
  const isos = Object.keys(SLUGS);
  let ok = 0;
  const rows = await mapLimitSettled(isos, 2, async (iso) => {
    const c = await refreshBondCurve(iso);
    if (c) ok++;
    return c;
  });
  await closeBrowser();
  logger.info({ refreshed: ok, of: isos.length, points: rows.filter(Boolean).length }, "bond-curves.refresh.done");
  return ok;
}
