import { complianceCheck } from "../core/approval/approval";
import { logger } from "../core/logger";
import { BudgetLedger } from "../core/models/model-router";
import { prisma } from "../core/db";
import { MissionRegistry, type Mission } from "../core/schedule/scheduler";
import { draftMorningBrief } from "../agents/macro";
import { scanOpportunities } from "../agents/rv";
import { buildWeeklyNote } from "../agents/strategist";
import { critique } from "../agents/critic";
import { checkFabrication } from "../agents/fabrication";
import { draftTweet } from "../agents/tweet";
import { extractAndStoreRecommendations } from "../agents/recommendations";
import { syncMarketData } from "../tools/data/fred";
import { discoverAndStore } from "../fundraising/discovery";
import { sweepEquityDesk, sweepFixedIncomeDesk } from "../desks/desk";
import { recordMissionRun } from "../lib/run";
import { DISCLAIMER } from "../lib/export";

/**
 * Bulaveur Capital's autonomous research missions. Each: gather data → research →
 * compliance + fabrication guardrail → store a ResearchNote (article + a draft
 * tweet). Nothing auto-publishes: the console surfaces the article, a copy-paste
 * tweet, and .md/.docx exports for manual newsletter posting. Cron is UTC.
 */
export { DISCLAIMER };

const COMPLIANCE = {
  requiredDisclaimer: DISCLAIMER,
  bannedPhrases: ["guaranteed return", "risk-free", "can't lose"],
  maxLength: 8000,
};

/** Merge compliance + fabrication findings into a single issues list. */
function collectIssues(complianceIssues: string[], fabFlagged: string[], critiqueIssues: string[] = []): string[] {
  return [
    ...complianceIssues,
    ...fabFlagged.map((f) => `unverified number: ${f}`),
    ...critiqueIssues.map((c) => `critic: ${c}`),
  ];
}

// ── Morning brief ─────────────────────────────────────────────────────
const morningBrief: Mission = {
  name: "morning-brief",
  cron: "30 11 * * 1-5", // weekdays 11:30 UTC (~06:30 ET pre-open)
  description: "Sync data → draft brief → compliance + fabrication check → store note + draft tweet.",
  run: () =>
    recordMissionRun("morning-brief", async () => {
      await syncMarketData();
      const brief = await draftMorningBrief();
      const fab = checkFabrication(brief.text, brief.dataContext);
      const checked = complianceCheck(brief.text, COMPLIANCE);
      const tweet = await draftTweet(checked.text, brief.ledger);
      const issues = collectIssues(checked.issues, fab.flagged);
      await prisma.researchNote.create({
        data: { kind: "morning_brief", title: `Morning brief ${brief.dataAsOf}`, body: checked.text, draftTweet: tweet, status: "in_review" },
      });
      logger.info({ issues: issues.length, costUsd: brief.ledger.totalUsd.toFixed(4) }, "morning-brief.stored");
      return { ledger: brief.ledger };
    }),
};

// ── Intraday opportunity scan ─────────────────────────────────────────
const opportunityScan: Mission = {
  name: "opportunity-scan",
  cron: "0 13,15,17,19 * * 1-5", // every 2h during US session
  description: "RVAgent screen → opportunity note → compliance/fabrication → store note + draft tweet.",
  run: () =>
    recordMissionRun("opportunity-scan", async () => {
      const ledger = new BudgetLedger();
      const { opportunities, dataContext } = await scanOpportunities(ledger);
      if (opportunities.length === 0) {
        logger.info("opportunity-scan: no ideas");
        return { ledger };
      }
      const body = opportunities
        .map(
          (o, i) =>
            `${i + 1}. ${o.title} — ${o.action.toUpperCase()} ${o.instrument} ` +
            `(conviction ${o.conviction}/5, ${o.horizon}).\n${o.thesis}`,
        )
        .join("\n\n");
      const fab = checkFabrication(body, dataContext);
      const checked = complianceCheck(body, COMPLIANCE);
      const tweet = await draftTweet(checked.text, ledger);
      await prisma.researchNote.create({
        data: {
          kind: "opportunity",
          title: `Opportunity scan ${new Date().toISOString().slice(0, 10)}`,
          body: checked.text,
          draftTweet: tweet,
          status: "in_review",
        },
      });
      logger.info({ ideas: opportunities.length, flagged: fab.flagged.length }, "opportunity-scan.stored");
      return { ledger };
    }),
};

// ── Weekly deep credit note ───────────────────────────────────────────
const weeklyCreditNote: Mission = {
  name: "weekly-credit-note",
  cron: "0 14 * * 3", // Wednesdays 14:00 UTC
  description: "Multi-agent weekly note (macro+credit+RV) → critic → recs → store note + draft tweet.",
  run: () =>
    recordMissionRun("weekly-credit-note", async () => {
      const issuer = await prisma.issuer.findFirst({ orderBy: { createdAt: "asc" } });
      const name = issuer?.name ?? "Ford Motor Company";
      const ticker = issuer?.ticker ?? "F";

      const note = await buildWeeklyNote(name, ticker);
      const crit = await critique(note.text, note.dataContext, note.ledger);
      const fab = checkFabrication(note.text, note.dataContext);
      const checked = complianceCheck(note.text, COMPLIANCE);
      const tweet = await draftTweet(checked.text, note.ledger);

      const rn = await prisma.researchNote.create({
        data: { kind: "credit_note", title: `Weekly Credit Note: ${name}`, body: checked.text, draftTweet: tweet, status: "in_review" },
      });
      const recs = await extractAndStoreRecommendations(rn.id, checked.text);
      const issues = collectIssues(checked.issues, fab.flagged, crit.approved ? [] : crit.issues);
      logger.info({ recs, approved: crit.approved, issues: issues.length, costUsd: note.ledger.totalUsd.toFixed(4) }, "weekly-note.stored");
      return { ledger: note.ledger };
    }),
};

// ── Fundraising: auto-scout funding opportunities (populate the pipeline) ──
const opportunityDiscovery: Mission = {
  name: "opportunity-discovery",
  cron: "0 9 * * 1", // Mondays 09:00 UTC
  description: "Scout grant/ecosystem/VC opportunities for Piron → add to the pipeline as `scouted`.",
  run: () =>
    recordMissionRun("opportunity-discovery", async () => {
      const ledger = new BudgetLedger();
      const res = await discoverAndStore(undefined, ledger);
      logger.info({ ...res, costUsd: ledger.totalUsd.toFixed(4) }, "opportunity-discovery.stored");
      return { ledger };
    }),
};

// ── Research desks (engine-backed deep-dives) ─────────────────────────
const equityDesk: Mission = {
  name: "equity-desk",
  cron: "0 6 * * 1", // Mondays 06:00 UTC
  description: "Weekly equity deep-dives across the watchlist (full reports).",
  run: () =>
    recordMissionRun("equity-desk", async () => {
      await sweepEquityDesk();
    }),
};

const fixedIncomeDesk: Mission = {
  name: "fixed-income-desk",
  cron: "0 7 * * 1", // Mondays 07:00 UTC
  description: "Weekly sovereign/credit deep-dives across FI regions (full reports).",
  run: () =>
    recordMissionRun("fixed-income-desk", async () => {
      await sweepFixedIncomeDesk();
    }),
};

export const missions = new MissionRegistry().register(
  morningBrief,
  opportunityScan,
  weeklyCreditNote,
  opportunityDiscovery,
  equityDesk,
  fixedIncomeDesk,
);
