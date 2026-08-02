import type { Source, SearchResult, SourceClass } from "../types";
import { getJson, getText, rateLimiter } from "../http";
import { logger } from "../../core/logger";

/** Minimal RSS <item> parser (title/link/pubDate). */
function parseRss(xml: string, limit: number, source: string, sourceClass: SourceClass): SearchResult[] {
  return xml
    .split(/<item[ >]/i)
    .slice(1, limit + 1)
    .map((it) => {
      const pick = (tag: string) =>
        (it.match(new RegExp(`<${tag}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`, "i"))?.[1] ?? "").trim();
      return { title: pick("title"), url: pick("link"), publishedAt: pick("pubDate") || undefined, source, sourceClass };
    })
    .filter((r) => r.url && r.title);
}

// ── GDELT — global news, 100+ languages (rate-limited ~1 req/5s) ───────
const gdeltThrottle = rateLimiter(5200);
interface GdeltArt { url: string; title?: string; domain?: string; seendate?: string }
export const gdelt: Source = {
  id: "gdelt",
  name: "GDELT (global news)",
  classes: ["news", "sentiment"],
  async search(query, opts) {
    await gdeltThrottle();
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=ArtList&format=json&maxrecords=${opts?.limit ?? 12}&sort=DateDesc`;
    try {
      const json = await getJson<{ articles?: GdeltArt[] }>(url);
      return (json.articles ?? []).map((a) => ({
        title: a.title || a.domain || a.url,
        url: a.url,
        snippet: a.domain,
        source: "gdelt",
        sourceClass: "news" as const,
        publishedAt: a.seendate,
      }));
    } catch (e) {
      logger.debug({ err: String(e) }, "gdelt.search.fail");
      return [];
    }
  },
};

// ── Google News RSS ───────────────────────────────────────────────────
export const googleNews: Source = {
  id: "google-news",
  name: "Google News",
  classes: ["news"],
  async search(query, opts) {
    try {
      const xml = await getText(
        `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`,
      );
      return parseRss(xml, opts?.limit ?? 10, "google-news", "news");
    } catch (e) {
      logger.debug({ err: String(e) }, "googlenews.search.fail");
      return [];
    }
  },
};

// ── Hacker News (Algolia) — tech/finance discussion ───────────────────
interface HnHit { title?: string; story_title?: string; url?: string; objectID: string; created_at?: string }
export const hackerNews: Source = {
  id: "hn",
  name: "Hacker News",
  classes: ["news", "sentiment"],
  async search(query, opts) {
    try {
      const j = await getJson<{ hits?: HnHit[] }>(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=${opts?.limit ?? 5}`,
      );
      return (j.hits ?? [])
        .map((h) => ({
          title: h.title || h.story_title || "HN discussion",
          url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
          source: "hn",
          sourceClass: "news" as const,
          publishedAt: h.created_at,
        }))
        .filter((r) => r.url);
    } catch (e) {
      logger.debug({ err: String(e) }, "hn.search.fail");
      return [];
    }
  },
};
