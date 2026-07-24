import { z } from "zod";
import { BudgetLedger, routedGenerateObject } from "../core/models/model-router";

/**
 * Opportunity intake. A funder's application form arrives as a link plus
 * screenshots of the fields; this turns the captured text (page text + OCR/vision
 * of the screenshots, or a pasted field list) into a structured spec the
 * application-builder can answer field by field. Extract only what's present —
 * never invent fields.
 */
export const FormFieldSchema = z.object({
  label: z.string(),
  type: z.enum(["short_text", "long_text", "url", "number", "select", "file", "email", "other"]),
  required: z.boolean(),
  limit: z.string().optional().describe("length limit if stated, e.g. '300 words', '500 characters'"),
  hint: z.string().optional().describe("helper text / what the funder is looking for in this field"),
});
export type FormField = z.infer<typeof FormFieldSchema>;

export const IntakeSchema = z.object({
  funder: z.string(),
  program: z.string().optional(),
  amount: z.string().optional().describe("grant/check size if stated"),
  deadline: z.string().optional(),
  priorities: z.string().optional().describe("the funder's stated priorities / evaluation criteria"),
  fields: z.array(FormFieldSchema).min(1),
});
export type Intake = z.infer<typeof IntakeSchema>;

export interface IntakeInput {
  url?: string;
  /** Page text and/or OCR/vision transcription of the field screenshots (or a pasted field list). */
  formText: string;
}

export async function parseOpportunityForm(input: IntakeInput, ledger = new BudgetLedger()): Promise<Intake> {
  const { object } = await routedGenerateObject({
    task: { capability: "extraction", complexity: "medium", label: "opportunity-intake" },
    schema: IntakeSchema,
    ledger,
    system:
      "You extract the structure of a grant/investment application form. From the page text and field captures, " +
      "list every field the applicant must complete (label, type, required, any length limit, and what the funder wants), " +
      "plus the funder, program, amount, deadline, and stated priorities. Extract only what is present; never invent fields.",
    prompt: `${input.url ? `Form URL: ${input.url}\n` : ""}Form text / field captures:\n${input.formText}`,
  });
  return object;
}
