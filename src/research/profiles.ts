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
      "Recommendation",
      "Business & Unit Economics",
      "Financials & Forecast",
      "Investment Thesis & Variant Perception",
      "Catalysts",
      "Valuation & Scenarios",
      "Sentiment & Positioning Signals",
      "Competitive & Sector Context",
      "Risks & Mitigants",
    ],
    objectiveHints:
      "Equity stock pitch to generate alpha for a trading desk that will trade on it. You MUST deliver, with hard numbers: " +
      "a directional RECOMMENDATION (LONG or SHORT — avoid neutral) with the current share price, the % it is mispriced, and the top " +
      "2-3 reasons the price re-rates in the next 6-12 months; business & unit economics; historical AND forward financials (revenue, " +
      "growth, margins, EPS, key balance-sheet & cash-flow lines) as tables; an INVESTMENT THESIS built on a VARIANT PERCEPTION — what " +
      "consensus is getting wrong, tied to a per-share impact; CATALYSTS in the next 6-12 months, split into hard (earnings, deals, " +
      "trials) vs soft, each with a rough per-share impact; VALUATION across BASE / BULL / BEAR scenarios with an implied share price " +
      "for each (DCF with stated discount rate & terminal growth, supported by comparable multiples), demonstrating an ASYMMETRIC " +
      "risk-reward (more upside than downside for a long; the reverse for a short); competitive & sector context; and RISKS specific to " +
      "the name, each with a mitigant (stop level, hedge, offsetting position, or liquidation-value floor). Pull primary financials from " +
      "filings/results; seek analyst estimates and the current share price.",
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
