/**
 * The copy gate. Storytelling sells a startup; jargon and hype kill it. This is
 * the deterministic, programmatic version of src/knowledge/piron/messaging-
 * guardrails.md — every fundraising draft runs through it before a human sees it.
 * Hype words hard-fail; jargon is flagged for the writer to translate.
 */
export const BANNED_HYPE = [
  "guaranteed",
  "risk-free",
  "democratize",
  "democratizing",
  "revolutionize",
  "revolutionary",
  "unlock",
  "future of finance",
  "not just another",
  "disrupt",
  "game-changer",
  "seamless",
  "passive income",
  "to the moon",
  "10x your",
  "best-in-class",
];

/** Plumbing that should never lead the story (keep it in the tech/appendix beat). */
export const JARGON = ["erc-4626", "erc4626", "composability", "primitive", "tvl", " rwa"];

export interface MessagingResult {
  /** true when there are no banned hype phrases. */
  ok: boolean;
  hype: string[];
  jargon: string[];
}

export function checkMessaging(text: string): MessagingResult {
  const lower = text.toLowerCase();
  const hype = BANNED_HYPE.filter((w) => lower.includes(w));
  const jargon = JARGON.filter((w) => lower.includes(w)).map((w) => w.trim());
  return { ok: hype.length === 0, hype, jargon };
}
