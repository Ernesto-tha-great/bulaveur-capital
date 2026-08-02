import type { Source } from "../types";
import { getJson } from "../http";
import { logger } from "../../core/logger";

// ── Wikipedia (search + article URLs) ─────────────────────────────────
interface WikiSearch { query?: { search?: { title: string; snippet?: string }[] } }
export const wikipedia: Source = {
  id: "wikipedia",
  name: "Wikipedia",
  classes: ["reference", "web"],
  async search(query, opts) {
    try {
      const j = await getJson<WikiSearch>(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${opts?.limit ?? 5}&format=json&origin=*`,
      );
      return (j.query?.search ?? []).map((s) => ({
        title: s.title,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/ /g, "_"))}`,
        snippet: s.snippet ? s.snippet.replace(/<[^>]+>/g, "") : undefined,
        source: "wikipedia",
        sourceClass: "reference" as const,
      }));
    } catch (e) {
      logger.debug({ err: String(e) }, "wikipedia.search.fail");
      return [];
    }
  },
};

// ── General web search via SearXNG (best-effort; self-host for reliability) ──
const SEARX = process.env.SEARXNG_URL
  ? [process.env.SEARXNG_URL]
  : ["https://searx.be", "https://searxng.site", "https://search.rhscz.eu"];
interface SearxResp { results?: { title: string; url: string; content?: string }[] }
export const webSearch: Source = {
  id: "web",
  name: "Web search (SearXNG)",
  classes: ["web"],
  async search(query, opts) {
    for (const base of SEARX) {
      try {
        const j = await getJson<SearxResp>(`${base}/search?q=${encodeURIComponent(query)}&format=json`, { timeoutMs: 10_000 });
        const results = (j.results ?? []).slice(0, opts?.limit ?? 8);
        if (results.length) {
          return results.map((r) => ({ title: r.title, url: r.url, snippet: r.content, source: "web", sourceClass: "web" as const }));
        }
      } catch (e) {
        logger.debug({ base, err: String(e) }, "websearch.instance.fail");
      }
    }
    return [];
  },
};
