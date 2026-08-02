import { BudgetLedger, routedGenerateText } from "../core/models/model-router";
import { searchSources, fetchUrl } from "../sources/registry";
import { logger } from "../core/logger";

/**
 * Quick funder profile from the free source layer, so applications and pitches are
 * tailored to the actual funder (thesis, stage, notable investments/grants, what
 * they look for). Lightweight (a few searches + reads + one cheap synthesis) — not
 * the full deep-research engine.
 */
export async function researchFunder(funder: string, ledger?: BudgetLedger): Promise<string> {
  const results = await searchSources(`${funder} investment thesis portfolio focus grants`, {
    classes: ["news", "web", "reference"],
    perSourceLimit: 4,
  });
  if (results.length === 0) return "";

  const top = results.slice(0, 4);
  const reads = await Promise.allSettled(top.slice(0, 3).map((r) => fetchUrl(r.url, 4000)));
  const corpus = top
    .map((r, i) => {
      const rr = reads[i];
      const text = rr && rr.status === "fulfilled" ? rr.value : r.snippet ?? "";
      return `${r.title} (${r.url})\n${text}`.slice(0, 3000);
    })
    .join("\n\n---\n\n");

  try {
    const { text } = await routedGenerateText({
      task: { capability: "draft", complexity: "medium", label: "funder-research" },
      ledger,
      system:
        "Summarize a funder for a startup preparing to apply or pitch: their thesis/focus, stage, notable investments or " +
        "grants, and what they look for + how to tailor. 150–250 words, grounded only in the sources. If little is known, say so.",
      prompt: `Funder: ${funder}\n\nSources:\n${corpus.slice(0, 12_000)}`,
    });
    return text.trim();
  } catch (e) {
    logger.warn({ funder, err: String(e) }, "funder-research.fail");
    return top.map((r) => `- ${r.title}: ${r.snippet ?? r.url}`).join("\n");
  }
}
