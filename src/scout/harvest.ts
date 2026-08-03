import { searchSources, type SearchResult } from "../sources/registry";

/**
 * The scout's beats — broad, cross-market queries it sweeps to see what's moving.
 * The point is discovery: surface signals across every region/instrument so the
 * scout can DECIDE what deserves a report, rather than running a fixed watchlist.
 */
const BEATS: string[] = [
  "emerging market treasury bill auction yields this week",
  "African sovereign bond eurobond yields Nigeria Kenya Egypt Ghana",
  "Latin America local bonds Brazil Mexico Colombia rates move",
  "emerging market central bank interest rate decision surprise",
  "sovereign credit rating change Moody's Fitch S&P emerging market",
  "frontier market debt distress default restructuring IMF programme",
  "emerging Asia local currency bonds India Indonesia Philippines yields",
  "MENA GCC Saudi Egypt bonds sukuk issuance",
  "emerging market currency selloff depreciation FX pressure",
  "African equities earnings Nigeria banks telcos cement",
  "emerging market equity earnings guidance surprise upgrade downgrade",
  "commercial paper money market rates emerging market",
];

/** Sweep the beats, dedupe by URL, keep the freshest — the raw signal pool. */
export async function harvestSignals(): Promise<SearchResult[]> {
  const batches = await Promise.all(
    BEATS.map((q) => searchSources(q, { classes: ["news", "macro", "markets", "ratings"], perSourceLimit: 3 }).catch(() => [])),
  );
  const seen = new Set<string>();
  const all = batches.flat().filter((r) => (seen.has(r.url) ? false : (seen.add(r.url), true)));
  // Newest first when we have dates, else keep search rank.
  all.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
  return all.slice(0, 70);
}
