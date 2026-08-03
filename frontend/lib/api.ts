// The browser always talks to the Next.js service on its current origin.
// A server-only Route Handler forwards these requests to the private API.
const BASE = "";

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

export const REPORT_PROFILES = ["deep_research", "equity", "fixed_income", "sector"] as const;
export type ReportProfile = (typeof REPORT_PROFILES)[number];

export interface Finding {
  id: string;
  objective: string;
  claim: string;
  value?: string | null;
  sourceUrl: string;
  sourceTitle?: string | null;
  sourceClass?: string | null;
}
export interface ChartSpec {
  title: string;
  type: "bar" | "line";
  unit?: string | null;
  source?: string | null;
  series: { label: string; value: number }[];
}
export interface ReportImage {
  url: string;
  caption: string;
  credit: string;
}
export interface EquitySignal {
  sentimentScore: number;
  sentimentLabel: "bullish" | "neutral" | "bearish" | "mixed";
  momentum: string;
  estimateRevisionRisk: "up" | "flat" | "down";
  statements: { speaker: string; gist: string; stance: "bullish" | "neutral" | "bearish"; readThrough: string }[];
  catalysts: string[];
  relationshipSignals: string[];
}
export interface ResearchReport {
  id: string;
  kind: ReportProfile;
  subject: string;
  region?: string | null;
  profile: string;
  title: string;
  executiveSummary?: string | null;
  bodyMarkdown: string;
  sections?: { charts?: ChartSpec[]; signal?: EquitySignal; images?: ReportImage[] } | null;
  teaser?: string | null;
  tweet?: string | null;
  status: string;
  costUsd: number;
  createdAt: string;
  findings?: Finding[];
}
/** One concrete position the PM books in a product. */
export interface Position {
  instrument: string;
  country: string;
  type: string;
  tenorDays: number;
  indicativeYieldPct: number | null;
  sizePct: number;
  sizeNote: string | null;
  timing: string;
  almTier: string | null;
  basedOn: string | null;
  rationale: string;
}
export interface ProductPlan {
  product: "Flexible Yield" | "Fixed Yield" | "Term Deals";
  mandate: string;
  reserveTargetPct: number;
  walDays: number | null;
  positions: Position[];
  liquidityCheck: string;
  concentrationCheck: string;
  risks: string[];
}
/** The full PM book (stored in the plan record's `pools` field). */
export interface PlanBody {
  thesis: string;
  marketView: string;
  products: ProductPlan[];
  crossPortfolioNotes: string;
}
export interface AllocationPlan {
  id: string;
  createdAt: string;
  summary: string; // = thesis
  pools: PlanBody; // full instrument-level plan
  crossPortfolioNotes?: string | null;
  poolState?: string | null;
  status: string;
  costUsd: number;
}
export interface SweepStatus {
  running: { equity: boolean; fixed_income: boolean; regional_fi?: boolean };
}
export interface ScoutSignal {
  id: string;
  subject: string;
  region?: string | null;
  profile: string;
  headline: string;
  rationale: string;
  score: number;
  status: "watch" | "selected" | "reported" | "skipped";
  reportId?: string | null;
  createdAt: string;
}
export interface EquityName {
  name: string;
  ticker?: string;
  region?: string;
}
export interface FiRegion {
  name: string;
  subject: string;
  region: string;
  bloc?: string;
}
export interface FiRegionReport {
  name: string;
  countries: string[];
  subject: string;
}
export interface DeskUniverse {
  equity: EquityName[];
  fixedIncome: FiRegion[];
  regions?: FiRegionReport[];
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

  // ── Deep-research engine (full cited reports) ───────────────────────
  reports: (kind?: ReportProfile) =>
    req<ResearchReport[]>(`/api/research/reports${kind ? `?kind=${kind}` : ""}`),
  report: (id: string) => req<ResearchReport>(`/api/research/reports/${id}`),
  runDeep: (subject: string, profile: ReportProfile = "deep_research", region?: string) =>
    req<{ report: ResearchReport; findings: number; flags: string[] }>("/api/research/deep", {
      method: "POST",
      body: JSON.stringify({ subject, profile, region }),
    }),
  reportExportUrl: (id: string, format: "md" | "docx") =>
    `${BASE}/api/research/reports/${id}/export?format=${format}`,

  // ── Research desks (engine-backed deep-dives) ───────────────────────
  desks: () => req<DeskUniverse>("/api/desks"),
  runDeskDeepDive: (kind: "equity" | "fixed_income", subject: string, region?: string) =>
    req<ResearchReport>("/api/desks/run", { method: "POST", body: JSON.stringify({ kind, subject, region }) }),
  runRegionalAlpha: (region: string) =>
    req<ResearchReport>("/api/desks/run", { method: "POST", body: JSON.stringify({ kind: "regional_fi", region }) }),
  sweepDesks: (kind: "equity" | "fixed_income" | "regional_fi" | "both") =>
    req<{ started: string[]; running: SweepStatus["running"]; universe: { equity: number; fixedIncome: number } }>(
      "/api/desks/sweep",
      { method: "POST", body: JSON.stringify({ kind }) },
    ),
  sweepStatus: () => req<SweepStatus>("/api/desks/sweep"),
  scoutSignals: () => req<ScoutSignal[]>("/api/scout/signals"),
  runScout: (quota = 3) => req<{ started: boolean }>("/api/scout/run", { method: "POST", body: JSON.stringify({ quota }) }),
  scoutStatus: () => req<{ running: boolean }>("/api/scout/run"),

  // ── Portfolio manager (allocation plans) ────────────────────────────
  plans: () => req<AllocationPlan[]>("/api/advisory/plans"),
  planAllocate: (snapshot?: string) =>
    req<AllocationPlan>("/api/advisory/plan", { method: "POST", body: JSON.stringify({ snapshot }) }),

  // ── Fundraising: funder research ────────────────────────────────────
  funderResearch: (funder: string) =>
    req<{ funder: string; profile: string }>("/api/fundraising/funder-research", {
      method: "POST",
      body: JSON.stringify({ funder }),
    }),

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
