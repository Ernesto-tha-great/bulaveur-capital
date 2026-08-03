import type { ReportKind } from "@prisma/client";
import type { SourceClass } from "../sources/registry";

/** A report profile: the section template + planner guidance + source emphasis. */
export interface ReportProfile {
  kind: ReportKind;
  label: string;
  sections: string[];
  objectiveHints: string;
  defaultClasses: SourceClass[];
}

export const PROFILES: Record<string, ReportProfile> = {
  equity: {
    kind: "equity",
    label: "equity deep-dive (alpha note for a trading desk)",
    sections: [
      "Executive Summary",
      "Rating, Price Target & Thesis",
      "Business & Unit Economics",
      "Financials & Forecast",
      "Valuation",
      "Catalysts & Estimate Revisions",
      "Sentiment & Positioning Signals",
      "Variant Perception",
      "Competitive & Sector Context",
      "Risks & What Would Change Our Mind",
    ],
    objectiveHints:
      "Equity deep-dive to generate alpha for a trading desk that will trade on it. You MUST cover, with hard numbers: " +
      "a RATING (Buy/Hold/Sell ≙ Long/Short) with a specific PRICE TARGET and implied upside/downside % vs the current price; " +
      "business & unit economics; detailed financials — historical AND forward estimates (revenue, growth, gross/operating/net " +
      "margins, EPS, key balance-sheet & cash-flow lines) as tables; VALUATION that derives the target (comparable multiples — " +
      "P/E, EV/EBITDA, P/B vs peers and the stock's own history — and/or a DCF with a stated discount rate & terminal growth); " +
      "near-term catalysts and the estimate-revision setup; a VARIANT PERCEPTION (what consensus is missing and the evidence " +
      "we could be right); competitive & sector context; and what would invalidate the call. Pull primary financials from filings/results; " +
      "seek analyst estimates and current share price.",
    defaultClasses: ["filings", "fundamentals", "news", "markets", "reference", "web"],
  },
  fixed_income: {
    kind: "fixed_income",
    label: "sovereign & money-market deep-dive (fixed-income trade note)",
    sections: [
      "Executive Summary",
      "House View & Trade Recommendation",
      "Macro & Monetary Policy",
      "The Bill Curve & Money Markets",
      "Government Bonds & Sukuk",
      "Corporate & Commercial Paper",
      "Issuance & Auction Calendar",
      "Credit, Reserves & Debt Sustainability",
      "Relative Value & Risks",
    ],
    objectiveHints:
      "Sovereign & money-market deep-dive for a short-duration EM fixed-income fund that feeds a trading desk. You MUST cover, " +
      "with hard numbers: the policy rate, inflation, FX and FX reserves; the Treasury-bill / OMO curve with the latest AUCTION " +
      "STOP RATES by tenor (e.g. 91 / 182 / 364-day) and bid-to-cover; government bonds (FGN/local) and sukuk with yields by tenor; " +
      "commercial paper and short corporate paper rates; the upcoming issuance / auction calendar; credit ratings and debt " +
      "sustainability; and an explicit RELATIVE-VALUE view naming which specific instruments/tenors are cheap or rich, with an " +
      "actionable trade recommendation (which paper to buy/avoid, duration stance, carry). Seek PRIMARY data: the central bank and " +
      "debt-management-office auction results and issuance calendar — not just news commentary.",
    defaultClasses: ["macro", "markets", "news", "reference", "ratings", "web", "filings"],
  },
  regional_fi: {
    kind: "fixed_income",
    label: "regional fixed-income alpha note (cross-country relative value)",
    sections: [
      "Executive Summary",
      "Top Trades — The Alpha",
      "Regional Macro & Rates Backdrop",
      "Cross-Country Rate & Curve Comparison",
      "Best Opportunities by Instrument",
      "Curve & Duration Positioning",
      "Relative Value Ranking",
      "Risks & What Would Change the View",
    ],
    objectiveHints:
      "Regional fixed-income ALPHA hunt across all major countries in the region for a short-duration EM fund + trading desk. " +
      "The job is to answer 'what do I buy in this region?' For EACH country cover policy rate, inflation, FX, and T-bill/bond " +
      "yields (use the official sovereign-rate series and news auction prints), then RANK cross-country and name the SPECIFIC " +
      "instruments/tenors/countries to BUY or AVOID — the alpha. You MUST build a cross-country comparison TABLE (country · policy " +
      "rate · key bill/bond yields · FX trend · rating · view) and a ranked list of the best trades with entry level, tenor, carry, " +
      "and why it beats the alternatives. Ground every rate in the findings and date-stamp levels that may be stale.",
    defaultClasses: ["macro", "markets", "news", "ratings", "reference", "web"],
  },
  sector: {
    kind: "sector",
    label: "sector / industry deep-dive",
    sections: [
      "Executive Summary",
      "Investment Implications",
      "Industry Overview",
      "Market Size & Growth",
      "Value Chain & Key Players",
      "Competitive Dynamics",
      "Regulation & Policy",
      "Outlook & Risks",
    ],
    objectiveHints:
      "Sector deep-dive: lead with the investment implications (who wins/loses, the tradeable angle), then industry overview, " +
      "market size & growth with numbers, value chain & key players, competitive dynamics, regulation, and outlook/risks.",
    defaultClasses: ["news", "reference", "web", "academic", "markets", "industry"],
  },
  deep_research: {
    kind: "deep_research",
    label: "deep research",
    sections: [
      "Executive Summary",
      "Key Takeaways",
      "Overview",
      "Analysis",
      "Data & Evidence",
      "Recent Developments",
      "Outlook & Implications",
    ],
    objectiveHints:
      "General deep dive: design objectives from the topic — lead with the key takeaways and the 'so what', then overview, " +
      "specific data/figures, analysis, recent developments, and outlook/implications. Prefer primary and data-bearing sources.",
    defaultClasses: ["news", "reference", "web", "filings", "fundamentals", "markets", "academic"],
  },
};

export function resolveProfile(key?: string): ReportProfile {
  return PROFILES[key ?? "deep_research"] ?? PROFILES.deep_research!;
}
