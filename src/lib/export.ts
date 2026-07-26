import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";

/**
 * Research articles are delivered as files to post manually (newsletter etc.):
 * Markdown and Word (.docx). No auto-publishing.
 */
export const DISCLAIMER =
  "Not investment advice. Informational only. Do your own research. — Bulaveur Capital";

export function noteToMarkdown(title: string, body: string): string {
  return `# ${title}\n\n${body}\n\n---\n\n_${DISCLAIMER}_\n`;
}

export async function noteToDocx(title: string, body: string): Promise<Buffer> {
  const paragraphs = [
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: title, bold: true })] }),
    new Paragraph({ text: "" }),
    ...body.split("\n").map((line) => new Paragraph({ text: line })),
    new Paragraph({ text: "" }),
    new Paragraph({ children: [new TextRun({ text: DISCLAIMER, italics: true, size: 18 })] }),
  ];
  const doc = new Document({ sections: [{ children: paragraphs }] });
  return Packer.toBuffer(doc);
}

/** Filesystem-safe slug for a download filename. */
export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "note";
}
