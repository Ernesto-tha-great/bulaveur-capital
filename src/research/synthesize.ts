import { BudgetLedger, routedGenerateText } from "../core/models/model-router";
import type { ReportProfile } from "./profiles";
import type { Finding } from "./worker";

/**
 * Write the full markdown report as a hedge-fund alpha note. Facts, figures and
 * rankings are grounded STRICTLY in the findings (no memory, no stale superlatives);
 * analysis, relative value and the trade recommendation are the analyst's judgment,
 * clearly framed. Clean prose — sources live behind the reader's toggle, not inline.
 */
export async function synthesize(
  topic: string,
  title: string,
  profile: ReportProfile,
  findings: Finding[],
  ledger: BudgetLedger,
  reviseNotes?: string,
): Promise<string> {
  const findingsText = findings
    .map((f) => `- (${f.objective}) ${f.claim}${f.value ? ` — ${f.value}` : ""}`)
    .join("\n");

  const { text } = await routedGenerateText({
    task: { capability: "draft", complexity: "high", label: "synthesize" },
    ledger,
    maxOutputTokens: 9000, // ~5000-word report needs headroom
    timeoutMs: 300_000, // full report generation runs well past the 120s default

    system:
      `You are a senior hedge-fund analyst writing a ${profile.label} for an investment committee and a trading desk that will ACT on it.\n\n` +
      `GROUNDING (critical): Base every fact, figure, rate and ranking ONLY on the FINDINGS below. Do NOT state facts from memory or general knowledge. ` +
      `Superlatives and rankings ("largest", "biggest", "first", "only", "leading", "fastest-growing") are frequently OUTDATED — never assert one unless a ` +
      `finding explicitly supports it; otherwise omit it. If the findings lack a figure you want, note the gap in one clause rather than guessing. ` +
      `You MAY and SHOULD reason, compare, interpret and form a view — the analysis and the recommendation are your judgment, framed as such — but the ` +
      `underlying facts must trace to the findings.\n\n` +
      `STRUCTURE: Use exactly these ## sections: ${profile.sections.join(", ")}. Present quantitative data as markdown TABLES — for fixed income the ` +
      `Treasury-bill / bond curve and auction stop rates (tenor · rate · date); for equities the financials (revenue, margins, EPS, key balance-sheet/cash-flow lines).\n\n` +
      `TRADE CALL: Include an explicit, executable recommendation.\n` +
      `• Equities: a RATING (Buy / Hold / Sell ≙ Long/Short); a derived PRICE TARGET and the implied UPSIDE/DOWNSIDE % vs the most recent price ` +
      `in the findings (if no current price is available, give the expected return from your valuation and flag the missing price — do NOT invent one); ` +
      `the VALUATION METHOD that produces the target (comparable multiples such as EV/EBITDA, P/E, P/B vs peers and the stock's own history, and/or a DCF ` +
      `with a stated discount rate and terminal growth, using only grounded inputs); a time horizon; the thesis; catalysts; and what would invalidate it. ` +
      `Show forward estimates (revenue, margins, EPS) as a forecast table where the findings support them.\n` +
      `• Fixed income: which specific instruments/tenors to BUY or AVOID, duration stance, and the carry/roll rationale.\n\n` +
      `PULL-QUOTES: Where the findings contain a notable statement (an executive, official, or analyst), surface 2–4 as markdown ` +
      `block quotes ("> …") with attribution — they add texture and evidence. Only quote what is in the findings.\n\n` +
      `VOICE: Write like a sharp buy-side analyst briefing the desk — conversational-expert, decisive, specific. Use rhetorical framing where it ` +
      `earns its place ("The real question is…"), bold the numbers and thresholds that matter, and keep paragraphs tight. No hype, no filler, ` +
      `no throat-clearing. Start the document with "# ${title}". Aim for 2500–5000 words. Do NOT include a sources/references/bibliography ` +
      `section and do NOT use bracketed [n] citation markers — write clean prose.`,
    prompt:
      `Topic: ${topic}\nReport title: ${title}\n` +
      (reviseNotes ? `\nREVISE to fix these problems (remove or correct unsupported/incorrect claims, fill gaps, keep it grounded): ${reviseNotes}\n` : "") +
      `\nFindings (your only source of facts):\n${findingsText}\n\nWrite the full report now.`,
  });
  return text;
}

/** Pull a section body out of the markdown (e.g. "Executive Summary"). */
export function extractSection(md: string, name: string): string | undefined {
  const re = new RegExp(`##\\s*${name}\\s*\\n([\\s\\S]*?)(?:\\n##\\s|$)`, "i");
  return md.match(re)?.[1]?.trim();
}
