import { prisma } from "../core/db";

/**
 * Distils Bulaveur's recent research into a compact brief the portfolio manager
 * reads before allocating. This is the link that was missing: the PM builds Piron's
 * pools from the desks' actual country yields, tenors, and credit views — not from
 * aggregate spreads alone.
 */
export interface ResearchDigest {
  text: string;
  reports: { id: string; subject: string; region: string | null; kind: string }[];
}

/** Prefer findings that carry a number (yields, tenors, rates) — the PM needs levels. */
function rankFindings<T extends { value: string | null; claim: string }>(findings: T[]): T[] {
  return [...findings].sort((a, b) => Number(!!b.value) - Number(!!a.value)).slice(0, 8);
}

export async function buildResearchDigest(): Promise<ResearchDigest> {
  // Latest report per subject, fixed-income first (that's where the instruments live).
  const reports = await prisma.researchReport.findMany({
    where: { kind: { in: ["fixed_income", "equity", "sector", "deep_research"] } },
    orderBy: { createdAt: "desc" },
    take: 24,
    include: { findings: { orderBy: { createdAt: "asc" } } },
  });

  // De-dupe to the freshest report per subject.
  const bySubject = new Map<string, (typeof reports)[number]>();
  for (const r of reports) if (!bySubject.has(r.subject)) bySubject.set(r.subject, r);
  const fresh = [...bySubject.values()];

  const fi = fresh.filter((r) => r.kind === "fixed_income").slice(0, 16);
  const rest = fresh.filter((r) => r.kind !== "fixed_income").slice(0, 6);
  const ordered = [...fi, ...rest];

  const blocks = ordered.map((r) => {
    const head = `## ${r.subject}${r.region ? ` (${r.region})` : ""} — ${r.kind}`;
    const summary = r.executiveSummary ? `\n${r.executiveSummary.slice(0, 600)}` : "";
    const facts = rankFindings(r.findings)
      .map((f) => `- ${f.claim}${f.value ? `: ${f.value}` : ""}`)
      .join("\n");
    return `${head}${summary}${facts ? `\nKey data:\n${facts}` : ""}`;
  });

  const text = blocks.join("\n\n").slice(0, 16_000);
  return {
    text: text || "(No research reports on file yet — run the desks first.)",
    reports: ordered.map((r) => ({ id: r.id, subject: r.subject, region: r.region, kind: r.kind })),
  };
}
