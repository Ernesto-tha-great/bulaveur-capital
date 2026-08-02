import { BudgetLedger, routedGenerateText } from "../core/models/model-router";
import type { ReportProfile } from "./profiles";
import type { Finding } from "./worker";

export interface Citation {
  n: number;
  url: string;
  title?: string;
}

/** Assign a stable [n] citation index to each unique source URL. */
export function buildCitations(findings: Finding[]): { citations: Citation[]; byUrl: Map<string, number> } {
  const byUrl = new Map<string, number>();
  const citations: Citation[] = [];
  for (const f of findings) {
    if (!byUrl.has(f.sourceUrl)) {
      const n = citations.length + 1;
      byUrl.set(f.sourceUrl, n);
      citations.push({ n, url: f.sourceUrl, title: f.sourceTitle });
    }
  }
  return { citations, byUrl };
}

/** Write the full markdown report, grounded strictly in the findings, with [n] citations. */
export async function synthesize(
  topic: string,
  title: string,
  profile: ReportProfile,
  findings: Finding[],
  citations: Citation[],
  byUrl: Map<string, number>,
  ledger: BudgetLedger,
  critique?: string,
): Promise<string> {
  const findingsText = findings
    .map((f) => `- (${f.objective}) ${f.claim}${f.value ? ` [${f.value}]` : ""} [${byUrl.get(f.sourceUrl)}]`)
    .join("\n");
  const sourceList = citations.map((c) => `[${c.n}] ${c.title ?? c.url} — ${c.url}`).join("\n");

  const { text } = await routedGenerateText({
    task: { capability: "draft", complexity: "high", label: "synthesize" },
    ledger,
    system:
      `You are a hedge-fund senior analyst writing a ${profile.label} as a full markdown report. Use ONLY the findings ` +
      `provided — never invent facts or numbers. Cite every non-obvious claim inline with [n] matching the source list. ` +
      `Structure the report with these sections (## headings): ${profile.sections.join(", ")}. Use markdown tables for ` +
      `numeric data. Target 2000–4000 words, sober and specific, no hype. End with a "## Sources" section listing each [n] and its URL.`,
    prompt:
      `Topic: ${topic}\nReport title: ${title}\n` +
      (critique ? `\nRevise to address these editor notes: ${critique}\n` : "") +
      `\nFindings (with [n] citation indices):\n${findingsText}\n\nSource list:\n${sourceList}\n\nWrite the full report now.`,
  });
  return text;
}

/** Pull a section body out of the markdown (e.g. "Executive Summary"). */
export function extractSection(md: string, name: string): string | undefined {
  const re = new RegExp(`##\\s*${name}\\s*\\n([\\s\\S]*?)(?:\\n##\\s|$)`, "i");
  return md.match(re)?.[1]?.trim();
}
