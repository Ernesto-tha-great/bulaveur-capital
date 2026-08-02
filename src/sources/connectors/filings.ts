import type { Source } from "../types";
import { getJson, SEC_UA } from "../http";
import { logger } from "../../core/logger";

/** SEC EDGAR full-text search over filings (free, needs a descriptive UA). */
interface EftsHit {
  _id: string; // "0001193125-24-000123:doc.htm"
  _source?: { display_names?: string[]; file_type?: string; file_date?: string; ciks?: string[] };
}
interface EftsResp { hits?: { hits?: EftsHit[] } }

export const edgarSearch: Source = {
  id: "edgar",
  name: "SEC EDGAR filings",
  classes: ["filings"],
  async search(query, opts) {
    try {
      const j = await getJson<EftsResp>(
        `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(`"${query}"`)}`,
        { headers: { "user-agent": SEC_UA } },
      );
      return (j.hits?.hits ?? []).slice(0, opts?.limit ?? 10).map((h) => {
        const [accession, doc] = h._id.split(":");
        const cik = h._source?.ciks?.[0];
        const url =
          cik && accession && doc
            ? `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replace(/-/g, "")}/${doc}`
            : `https://efts.sec.gov/LATEST/search-index?q=${encodeURIComponent(`"${query}"`)}`;
        return {
          title: `${h._source?.display_names?.[0] ?? "SEC filing"} — ${h._source?.file_type ?? "filing"}`.trim(),
          url,
          snippet: h._source?.file_date ? `Filed ${h._source.file_date}` : undefined,
          source: "edgar",
          sourceClass: "filings" as const,
          publishedAt: h._source?.file_date,
        };
      });
    } catch (e) {
      logger.debug({ err: String(e) }, "edgar.search.fail");
      return [];
    }
  },
};
