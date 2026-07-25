import type { ModelMessage } from "ai";
import { BudgetLedger, routedGenerateText } from "../core/models/model-router";

/**
 * Vision intake — read a funder's form directly from the field screenshots. A
 * multimodal model transcribes each field to text, which the existing intake then
 * structures. Routes to the frontier (multimodal) tier via the `vision` capability.
 */
const INSTRUCTION =
  "These are screenshots of a grant/investment application form. Transcribe every field as plain text. " +
  "For each field give: its label, input type, whether it's required, any character/word limit, and helper text. " +
  "Also note the funder/program, amount, deadline, and any stated priorities if visible. One field per line.";

/** Transcribe form screenshots (image URLs or data URIs) to text via a vision model. */
export async function transcribeScreenshots(images: string[], ledger = new BudgetLedger()): Promise<string> {
  const messages: ModelMessage[] = [
    {
      role: "user",
      content: [
        { type: "text", text: INSTRUCTION },
        ...images.map((image) => ({ type: "image" as const, image })),
      ],
    },
  ];
  const { text } = await routedGenerateText({
    task: { capability: "vision", complexity: "high", label: "screenshot-transcribe" },
    messages,
    ledger,
  });
  return text;
}
