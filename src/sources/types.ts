/**
 * The source layer — a registry of free data/search connectors the research engine
 * calls. Every connector implements `search(query)`; connectors that expose numeric
 * data put the datum in the result snippet with a citable URL, so the engine treats
 * search and data uniformly. Generic URL reading is `fetchUrl` (see http.ts).
 */
export type SourceClass =
  | "news"
  | "web"
  | "reference"
  | "filings"
  | "fundamentals"
  | "markets"
  | "macro"
  | "sanctions"
  | "legal"
  | "ip"
  | "academic"
  | "ratings"
  | "sentiment"
  | "industry"
  | "piron";

export interface SearchResult {
  title: string;
  url: string;
  snippet?: string;
  /** connector id, e.g. "gdelt" */
  source: string;
  sourceClass: SourceClass;
  /** ISO date if known — used for recency ranking */
  publishedAt?: string;
  /** ranking score assigned by the registry */
  score?: number;
}

export interface Source {
  id: string;
  name: string;
  classes: SourceClass[];
  /** True if it needs an env key that may be absent (registry skips it if so). */
  requiresKey?: boolean;
  /** Whether the required key is present (evaluated at call time). */
  available?: () => boolean;
  search(query: string, opts?: { limit?: number }): Promise<SearchResult[]>;
}
