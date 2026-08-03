import type { Source } from "../types";
import { getText, getJson } from "../http";
import { logger } from "../../core/logger";

/** arXiv — open-access preprints (econ/finance/CS). Atom XML API. */
export const arxiv: Source = {
  id: "arxiv",
  name: "arXiv",
  classes: ["academic"],
  async search(query, opts) {
    try {
      const xml = await getText(
        `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&max_results=${opts?.limit ?? 5}&sortBy=relevance`,
      );
      return xml
        .split(/<entry>/)
        .slice(1, (opts?.limit ?? 5) + 1)
        .map((e) => {
          const pick = (t: string) => (e.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1] ?? "").replace(/\s+/g, " ").trim();
          return {
            title: pick("title"),
            url: pick("id"),
            snippet: pick("summary").slice(0, 220),
            source: "arxiv",
            sourceClass: "academic" as const,
          };
        })
        .filter((r) => r.url && r.title);
    } catch (e) {
      logger.debug({ err: String(e) }, "arxiv.search.fail");
      return [];
    }
  },
};

interface OpenAlexResp {
  results?: {
    display_name?: string;
    doi?: string | null;
    id?: string;
    publication_year?: number;
    cited_by_count?: number;
    abstract_inverted_index?: Record<string, number[]> | null;
  }[];
}

/** Reconstruct an abstract from OpenAlex's inverted index. */
function deInvert(idx?: Record<string, number[]> | null): string {
  if (!idx) return "";
  const words: string[] = [];
  for (const [w, positions] of Object.entries(idx)) for (const p of positions) words[p] = w;
  return words.join(" ").slice(0, 240);
}

/** OpenAlex — 250M+ scholarly works across every field. Free, no key. */
export const openAlex: Source = {
  id: "openalex",
  name: "OpenAlex",
  classes: ["academic"],
  async search(query, opts) {
    try {
      const data = await getJson<OpenAlexResp>(
        `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${Math.min(opts?.limit ?? 4, 6)}&sort=relevance_score:desc`,
        { timeoutMs: 12_000 },
      );
      return (data.results ?? [])
        .map((w) => ({
          title: w.display_name ?? "",
          url: w.doi ? `https://doi.org/${w.doi.replace(/^https?:\/\/doi\.org\//, "")}` : w.id ?? "",
          snippet:
            `${w.publication_year ?? ""}${w.cited_by_count ? ` · ${w.cited_by_count} citations` : ""}. ` +
            deInvert(w.abstract_inverted_index),
          source: "openalex",
          sourceClass: "academic" as const,
          publishedAt: w.publication_year ? `${w.publication_year}-01-01` : undefined,
        }))
        .filter((r) => r.url && r.title);
    } catch (e) {
      logger.debug({ err: String(e) }, "openalex.search.fail");
      return [];
    }
  },
};
