import type { Source, SearchResult } from "../types";
import { getJson } from "../http";

/**
 * Entity / reference connectors — structured facts about companies and organisations
 * from open registries (Wikidata, GLEIF). Free, no key. Useful for grounding who a
 * company is, its legal identity, jurisdiction, and status.
 */

interface WikidataSearch {
  search?: { id: string; label?: string; description?: string; concepturi?: string }[];
}

export const wikidata: Source = {
  id: "wikidata",
  name: "Wikidata",
  classes: ["reference"],
  async search(query: string, opts): Promise<SearchResult[]> {
    const limit = Math.min(opts?.limit ?? 3, 5);
    try {
      const data = await getJson<WikidataSearch>(
        `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&format=json&limit=${limit}&origin=*`,
        { timeoutMs: 12_000 },
      );
      return (data.search ?? [])
        .filter((s) => s.description)
        .map((s) => ({
          title: `${s.label ?? s.id} — ${s.description}`,
          url: s.concepturi ?? `https://www.wikidata.org/wiki/${s.id}`,
          snippet: s.description,
          source: "wikidata",
          sourceClass: "reference" as const,
          score: 2,
        }));
    } catch {
      return [];
    }
  },
};

interface GleifResponse {
  data?: {
    attributes?: {
      entity?: {
        legalName?: { name?: string };
        legalAddress?: { country?: string; city?: string };
        status?: string;
        legalForm?: { id?: string };
      };
      registration?: { status?: string };
    };
    id?: string;
  }[];
}

export const gleif: Source = {
  id: "gleif",
  name: "GLEIF (Legal Entity Identifier)",
  classes: ["legal", "reference"],
  async search(query: string): Promise<SearchResult[]> {
    try {
      const data = await getJson<GleifResponse>(
        `https://api.gleif.org/api/v1/lei-records?filter[entity.legalName]=${encodeURIComponent(query)}&page[size]=2`,
        { timeoutMs: 12_000 },
      );
      return (data.data ?? []).slice(0, 2).map((d) => {
        const e = d.attributes?.entity;
        const loc = [e?.legalAddress?.city, e?.legalAddress?.country].filter(Boolean).join(", ");
        return {
          title: `${e?.legalName?.name ?? "Legal entity"} — LEI ${d.id}`,
          url: `https://search.gleif.org/#/record/${d.id}`,
          snippet: `Registered legal entity${loc ? ` in ${loc}` : ""}; LEI ${d.id}; status ${d.attributes?.registration?.status ?? e?.status ?? "n/a"}.`,
          source: "gleif",
          sourceClass: "legal" as const,
          score: 2,
        };
      });
    } catch {
      return [];
    }
  },
};
