import type { Source } from "../types";
import { getText } from "../http";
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
