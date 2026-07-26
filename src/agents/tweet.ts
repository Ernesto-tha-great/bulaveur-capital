import { BudgetLedger, routedGenerateText } from "../core/models/model-router";

/**
 * Draft a single copy-paste tweet (<=280 chars) from a research note. We no longer
 * auto-publish to X — the tweet is surfaced on the console for the analyst to post
 * manually. Runs on the cheap tier.
 */
export async function draftTweet(noteBody: string, ledger?: BudgetLedger): Promise<string> {
  const { text } = await routedGenerateText({
    task: { capability: "draft", complexity: "low", label: "draft-tweet" },
    ledger,
    system:
      "You write ONE sober tweet (max 280 characters) summarizing a hedge fund's fixed-income or equity research note. " +
      "Lead with the takeaway; cite one number if apt; no hype, no emoji spam, no cashtag spam. End with 'Not advice.' " +
      "Return ONLY the tweet text.",
    prompt: `Research note:\n${noteBody.slice(0, 2000)}\n\nWrite the tweet.`,
  });
  return text.trim().slice(0, 280);
}
