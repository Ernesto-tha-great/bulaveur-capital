import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";

const TeaserSchema = z.object({
  abstract: z.string().describe("2-3 sentence abstract that funnels readers to the full report"),
  tweet: z.string().describe("<=280 chars, sober, no hype, ends 'Not advice.'"),
});

/** The abbreviated teaser + tweet that drives readers to the full report. */
export async function makeTeaser(title: string, execSummary: string, ledger: BudgetLedger): Promise<{ abstract: string; tweet: string }> {
  const { object } = await routedGenerateObject({
    task: { capability: "draft", complexity: "medium", label: "research-teaser" },
    schema: TeaserSchema,
    ledger,
    system:
      "Write a 2-3 sentence abstract and one tweet (max 280 chars) that build interest in a hedge-fund research report and " +
      "funnel readers to the full piece. Sober, specific, no hype, no cashtag spam. The tweet ends with 'Not advice.'",
    prompt: `Title: ${title}\n\nExecutive summary:\n${execSummary.slice(0, 1500)}`,
  });
  return { abstract: object.abstract, tweet: object.tweet.slice(0, 280) };
}
