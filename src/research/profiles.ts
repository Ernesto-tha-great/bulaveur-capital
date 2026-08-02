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
    label: "equity deep-dive",
    sections: [
      "Executive Summary",
      "Company & Business Model",
      "Financial Performance & Valuation",
      "Ownership & Governance",
      "Operations & Capacity",
      "Competitive Landscape",
      "Sector Context",
      "Outlook & Risks",
    ],
    objectiveHints:
      "Company deep-dive: business model & overview, financial performance & valuation, ownership & governance, operations & capacity, competitive landscape, recent developments, and risks/outlook.",
    defaultClasses: ["filings", "fundamentals", "news", "reference", "markets", "web"],
  },
  fixed_income: {
    kind: "fixed_income",
    label: "fixed-income / sovereign deep-dive",
    sections: [
      "Executive Summary",
      "Macro & Regime",
      "Rates & Curve",
      "External Accounts & Reserves",
      "Debt Sustainability",
      "Credit & Ratings",
      "Politics & IMF",
      "Relative Value & Risks",
    ],
    objectiveHints:
      "Sovereign/credit deep-dive: macro regime, rates & curve, external accounts & reserves, debt sustainability, credit & ratings, politics/IMF programs, relative value and risks.",
    defaultClasses: ["macro", "news", "reference", "ratings", "web", "filings"],
  },
  sector: {
    kind: "sector",
    label: "sector / industry deep-dive",
    sections: [
      "Executive Summary",
      "Industry Overview",
      "Market Size & Growth",
      "Value Chain & Key Players",
      "Competitive Dynamics",
      "Regulation & Policy",
      "Outlook & Risks",
    ],
    objectiveHints:
      "Sector deep-dive: industry overview, market size & growth, value chain & key players, competitive dynamics, regulation, and outlook/risks.",
    defaultClasses: ["news", "reference", "web", "academic", "markets", "industry"],
  },
  deep_research: {
    kind: "deep_research",
    label: "deep research",
    sections: ["Executive Summary", "Overview", "Key Findings", "Analysis", "Recent Developments", "Outlook & Risks"],
    objectiveHints:
      "General deep dive: design objectives from the topic — overview, key facts/figures, recent developments, analysis, and outlook/risks.",
    defaultClasses: ["news", "reference", "web", "filings", "fundamentals", "markets", "academic"],
  },
};

export function resolveProfile(key?: string): ReportProfile {
  return PROFILES[key ?? "deep_research"] ?? PROFILES.deep_research!;
}
