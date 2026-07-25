import { extractText, getDocumentProxy } from "unpdf";

/**
 * PDF text extraction — pulls the text from an uploaded current deck (or any PDF)
 * so the deck-designer can ground a new design in the team's existing story/brand.
 */
export async function extractPdfText(data: ArrayBuffer | Uint8Array): Promise<string> {
  // pdf.js requires a plain Uint8Array (a Node Buffer is rejected), so copy into one.
  const bytes = data instanceof Uint8Array ? Uint8Array.from(data) : new Uint8Array(data);
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : text;
}

/** Fetch a PDF by URL and extract its text. */
export async function extractPdfTextFromUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch pdf ${res.status}`);
  return extractPdfText(await res.arrayBuffer());
}

/** Extract text from a base64-encoded PDF (as sent by a frontend upload). */
export async function extractPdfTextFromBase64(b64: string): Promise<string> {
  const clean = b64.replace(/^data:application\/pdf;base64,/, "");
  return extractPdfText(Buffer.from(clean, "base64"));
}
