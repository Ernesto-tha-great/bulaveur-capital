// Typed client for the Bulaveur Capital API (the Hono backend).
// Railway variables are easy to paste as a bare hostname. Normalize that to a
// valid HTTPS origin so the browser never treats it as a relative URL.
export function normalizeApiBase(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, "");
  if (!trimmed) return "http://localhost:8000";
  if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

const BASE = normalizeApiBase(process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000");

class ApiRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function messageForStatus(status: number): string {
  if (status === 401 || status === 403) return "You do not have permission to complete this request.";
  if (status === 404) return "The requested record could not be found.";
  if (status === 429) return "The service is busy. Please wait a moment and try again.";
  if (status >= 500) return "The data service is temporarily unavailable. Please try again shortly.";
  return "The data service could not complete the request. Check the information and try again.";
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...(init?.headers || {}) },
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError("Unable to reach live data. Please try again shortly.");
  }

  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      throw new ApiRequestError("The data service returned an unexpected response. Please try again shortly.");
    }
  }

  if (!res.ok) throw new ApiRequestError(messageForStatus(res.status));
  return body as T;
}

export const FUNDER_ARCHETYPES = ["ecosystem_grant", "rwa_fund", "category_vc", "angel"] as const;
export const FUNDING_KINDS = ["grant", "ecosystem", "investment", "accelerator", "angel"] as const;
export const ADVISORY_TOPICS = ["reserves", "allocation", "treasury"] as const;

export interface Overview {
  service: string;
  markets: number;
  counts: Record<string, number>;
}
export interface Market {
  code: string;
  name: string;
  region: string;
  currency: string;
  localSource?: string;
}
export interface Opportunity {
  id: string;
  name: string;
  funder: string;
  kind: string;
  url?: string | null;
  amount?: string | null;
  status: string;
  priorities?: string | null;
  notes?: string | null;
  fields?: unknown;
  createdAt: string;
  applications?: Application[];
  decks?: Deck[];
}
export interface Application {
  id: string;
  archetype: string;
  content: string;
  status: string;
  createdAt: string;
}
export interface Slide {
  n: number;
  title: string;
  body: string;
  notes: string;
  visual: string;
}
export interface Deck {
  id: string;
  title: string;
  audience?: string | null;
  slides: Slide[];
  version: number;
  createdAt: string;
}
export interface ResearchNote {
  id: string;
  kind: string;
  market?: string | null;
  title: string;
  body: string;
  draftTweet?: string | null;
  status: string;
  createdAt: string;
  recommendations?: Recommendation[];
}
export interface Recommendation {
  id: string;
  market?: string | null;
  action: string;
  rationale: string;
  conviction: number;
  actionability: number;
  shareability: number;
  horizon?: string | null;
}
export interface AdvisoryNote {
  id: string;
  topic: string;
  title: string;
  body: string;
  createdAt: string;
}
export interface Mission {
  name: string;
  cron: string;
  description?: string;
}

export const api = {
  overview: () => req<Overview>("/api/overview"),
  markets: () => req<Market[]>("/api/markets"),
  snapshot: (market: string) => req<{ market: string; observations: unknown[] }>(`/api/market/snapshot?market=${market}`),
  runDesk: (market: string) => req<{ note: ResearchNote; ideas: unknown[]; flagged: string[] }>("/api/research/desk", { method: "POST", body: JSON.stringify({ market }) }),
  runEquity: (ticker: string) => req<{ note: ResearchNote; ideas: unknown[]; flagged: string[] }>("/api/research/equity", { method: "POST", body: JSON.stringify({ ticker }) }),
  notes: () => req<ResearchNote[]>("/api/research/notes"),
  recommendations: () => req<Recommendation[]>("/api/research/recommendations"),
  exportUrl: (id: string, format: "md" | "docx") => `${BASE}/api/research/notes/${id}/export?format=${format}`,
  missions: () => req<Mission[]>("/api/missions"),
  runMission: (name: string) => req<{ queued: string }>(`/api/missions/${name}/run`, { method: "POST" }),

  opportunities: () => req<Opportunity[]>("/api/opportunities"),
  opportunity: (id: string) => req<Opportunity>(`/api/opportunities/${id}`),
  createOpportunity: (b: { name: string; funder: string; kind: string; url?: string; amount?: string; priorities?: string }) =>
    req<Opportunity>("/api/opportunities", { method: "POST", body: JSON.stringify(b) }),
  intake: (id: string, b: { formText?: string; images?: string[]; url?: string }) =>
    req<{ opportunity: Opportunity; fields: unknown[] }>(`/api/opportunities/${id}/intake`, { method: "POST", body: JSON.stringify(b) }),
  buildApplication: (id: string, archetype: string) =>
    req<{ application: Application; flagged: string[] }>(`/api/opportunities/${id}/application`, { method: "POST", body: JSON.stringify({ archetype }) }),
  designDeck: (id: string, archetype: string) =>
    req<Deck>(`/api/opportunities/${id}/deck`, { method: "POST", body: JSON.stringify({ archetype }) }),
  uploadDeck: (b: { label: string; kind: string; url?: string; pdfBase64?: string; extractedText?: string }) =>
    req<Deck>("/api/decks/upload", { method: "POST", body: JSON.stringify(b) }),
  scout: (focus?: string) => req<{ created: number; total: number }>("/api/discovery/scout", { method: "POST", body: JSON.stringify({ focus }) }),

  advisory: () => req<AdvisoryNote[]>("/api/advisory"),
  advise: (topic: string, situation: string) =>
    req<AdvisoryNote>("/api/advisory", { method: "POST", body: JSON.stringify({ topic, situation }) }),
};
