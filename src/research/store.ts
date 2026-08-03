import { prisma } from "../core/db";
import type { DeepResearchResult } from "./engine";

/** Persist a report + its findings (findings in one batch). */
export async function storeResearchReport(r: DeepResearchResult, region?: string) {
  const report = await prisma.researchReport.create({
    data: {
      kind: r.profile.kind,
      subject: r.subject,
      region: region ?? null,
      profile: r.profile.kind,
      title: r.title,
      executiveSummary: r.executiveSummary,
      bodyMarkdown: r.bodyMarkdown,
      sections:
        r.charts.length > 0 || r.signal || r.images.length > 0
          ? ({
              ...(r.charts.length > 0 ? { charts: r.charts } : {}),
              ...(r.images.length > 0 ? { images: r.images } : {}),
              ...(r.signal ? { signal: r.signal } : {}),
            } as never)
          : undefined,
      teaser: r.teaser,
      tweet: r.tweet,
      costUsd: r.costUsd,
      status: "in_review",
    },
  });
  if (r.findings.length > 0) {
    await prisma.finding.createMany({
      data: r.findings.map((f) => ({
        reportId: report.id,
        objective: f.objective,
        claim: f.claim,
        value: f.value ?? null,
        sourceUrl: f.sourceUrl,
        sourceTitle: f.sourceTitle ?? null,
        sourceClass: f.sourceClass ?? null,
      })),
    });
  }
  return report;
}
