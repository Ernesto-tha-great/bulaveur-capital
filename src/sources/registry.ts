import type { Source, SearchResult, SourceClass } from "./types";
import { logger } from "../core/logger";
import { gdelt, bingNews, googleNews, hackerNews } from "./connectors/news";
import { wikipedia, webSearch } from "./connectors/web";
import { edgarSearch } from "./connectors/filings";
import { yahoo, fx, coingecko, fdic } from "./connectors/markets";
import { sovereignRates } from "./connectors/rates";
import { worldBank, fredSearch } from "./connectors/macro";
import { secFinancials } from "./connectors/fundamentals";
import { wikidata, gleif } from "./connectors/entities";
import { arxiv, openAlex } from "./connectors/academic";

export { fetchUrl } from "./http";
export type { SearchResult, SourceClass, Source } from "./types";

/** All registered connectors. Grows toward the full 70+ free-source registry. */
export const SOURCES: Source[] = [
  gdelt,
  bingNews,
  googleNews,
  hackerNews,
  wikipedia,
  webSearch,
  edgarSearch,
  yahoo,
  fx,
  coingecko,
  fdic,
  sovereignRates,
  worldBank,
  fredSearch,
  secFinancials,
  wikidata,
  gleif,
  arxiv,
  openAlex,
];

const CLASS_PRIORITY: Record<SourceClass, number> = {
  filings: 5,
  fundamentals: 5,
  piron: 5,
  markets: 4,
  macro: 4,
  sanctions: 4,
  news: 3,
  reference: 3,
  legal: 3,
  academic: 3,
  ratings: 3,
  industry: 3,
  ip: 2,
  sentiment: 2,
  web: 2,
};

export const ALL_CLASSES: SourceClass[] = [...new Set(SOURCES.flatMap((s) => s.classes))];

function usable(sources: Source[]): Source[] {
  return sources.filter((s) => !s.available || s.available());
}

export function sourcesForClasses(classes?: SourceClass[]): Source[] {
  const all = usable(SOURCES);
  if (!classes || classes.length === 0) return all;
  return all.filter((s) => s.classes.some((c) => classes.includes(c)));
}

function normUrl(u: string): string {
  try {
    const x = new URL(u);
    return `${x.host}${x.pathname}`.replace(/\/$/, "").toLowerCase();
  } catch {
    return u.toLowerCase();
  }
}

function recencyBoost(publishedAt?: string): number {
  if (!publishedAt) return 0;
  // Handle ISO and GDELT's YYYYMMDDThhmmssZ.
  const iso = publishedAt.replace(/^(\d{4})(\d{2})(\d{2})T?/, "$1-$2-$3T");
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return 0;
  const days = (Date.now() - t) / 86_400_000;
  if (days < 0) return 1;
  if (days < 30) return 2;
  if (days < 365) return 1;
  return 0;
}

function score(r: SearchResult, terms: string[]): number {
  const hay = `${r.title} ${r.snippet ?? ""}`.toLowerCase();
  return (CLASS_PRIORITY[r.sourceClass] ?? 1) + terms.filter((t) => hay.includes(t)).length + recencyBoost(r.publishedAt);
}

/**
 * Search across the chosen connectors in parallel, dedupe by URL, and rank by
 * source-class priority + query-term overlap + recency. This is the retrieval
 * primitive the deep-research engine's objective workers call.
 */
export async function searchSources(
  query: string,
  opts?: { classes?: SourceClass[]; perSourceLimit?: number; sources?: string[] },
): Promise<SearchResult[]> {
  const chosen = usable(
    opts?.sources ? SOURCES.filter((s) => opts.sources?.includes(s.id)) : sourcesForClasses(opts?.classes),
  );
  const settled = await Promise.allSettled(chosen.map((s) => s.search(query, { limit: opts?.perSourceLimit ?? 6 })));

  const all: SearchResult[] = [];
  settled.forEach((res, i) => {
    if (res.status === "fulfilled") all.push(...res.value);
    else logger.debug({ source: chosen[i]?.id, err: String(res.reason) }, "source.search.fail");
  });

  const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  const seen = new Set<string>();
  const deduped = all.filter((r) => {
    if (!r.url) return false;
    const k = normUrl(r.url);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  for (const r of deduped) r.score = score(r, terms);
  return deduped.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}
