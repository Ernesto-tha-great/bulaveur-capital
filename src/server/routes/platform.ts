import { Hono } from "hono";
import { prisma } from "../../core/db";
import { logger } from "../../core/logger";
import { getMarketSnapshot } from "../../tools/data/fred";
import { allMarkets, getMarket } from "../../markets/registry";
import { runMarketDesk, formatMarketNote, rankIdeas } from "../../agents/em-desk";
import { runEquityDesk, formatEquityNote, rankEquityIdeas } from "../../agents/equity-desk";
import { checkFabrication } from "../../agents/fabrication";
import { draftTweet } from "../../agents/tweet";
import { noteToMarkdown, noteToDocx, slugify } from "../../lib/export";
import { deepResearch } from "../../research/engine";
import { storeResearchReport } from "../../research/store";
import { runEquityDeepDive, runSovereignDeepDive, runRegionalFIAlpha, sweepEquityDesk, sweepFixedIncomeDesk, sweepRegionalFI } from "../../desks/desk";
import { EQUITY_WATCHLIST, FI_REGIONS, FI_REGION_REPORTS } from "../../desks/registry";
import { adviseAllocation } from "../../advisory/pm";
import { runScout } from "../../scout/scout";
import { missions } from "../../missions/index";
import { makeQueue } from "../../core/queue/queue";

/**
 * The platform API — everything Bulaveur does *besides* fundraising, exposed so the
 * frontend surfaces every capability: fixed-income research (markets, desks, notes,
 * recommendations), market data, the autonomous missions, and a portfolio overview.
 */
export const platform = new Hono();

// ── Overview (dashboard counts) ───────────────────────────────────────
platform.get("/overview", async (c) => {
  const [opportunities, applications, decks, notes, recommendations, advisory, reports, plans] = await Promise.all([
    prisma.fundingOpportunity.count(),
    prisma.fundingApplication.count(),
    prisma.deck.count(),
    prisma.researchNote.count(),
    prisma.recommendation.count(),
    prisma.advisoryNote.count(),
    prisma.researchReport.count(),
    prisma.allocationPlan.count(),
  ]);
  return c.json({
    service: "bulaveur-capital",
    markets: allMarkets().length,
    counts: { opportunities, applications, decks, notes, recommendations, advisory, reports, plans },
  });
});

// ── Markets & market data ─────────────────────────────────────────────
platform.get("/markets", (c) => c.json(allMarkets()));

platform.get("/market/snapshot", async (c) => {
  const market = c.req.query("market") ?? "EM";
  const snap = await prisma.marketObservation.findMany({
    where: { market },
    orderBy: { asOf: "desc" },
    distinct: ["series"],
    take: 50,
  });
  return c.json({ market, observations: snap });
});

// ── Fixed-income research desks ───────────────────────────────────────
platform.get("/research/notes", async (c) => {
  const market = c.req.query("market") ?? undefined;
  const notes = await prisma.researchNote.findMany({
    where: market ? { market } : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { recommendations: true },
  });
  return c.json(notes);
});

platform.get("/research/recommendations", async (c) => {
  const recs = await prisma.recommendation.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return c.json(recs);
});

/** Run one market desk on demand → store a ranked em_market_note + recommendations. */
platform.post("/research/desk", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const code = String(b.market ?? "");
  if (!getMarket(code)) return c.json({ error: `unknown market; see GET /api/markets` }, 400);
  try {
    const result = await runMarketDesk(code);
    const body = formatMarketNote(result);
    const fab = checkFabrication(body, result.dataContext);
    const tweet = await draftTweet(body, result.ledger);
    const note = await prisma.researchNote.create({
      data: { kind: "em_market_note", market: result.market.code, title: `${result.market.name} EM FI desk`, body, draftTweet: tweet, status: "in_review" },
    });
    for (const i of rankIdeas(result.read.ideas)) {
      await prisma.recommendation.create({
        data: {
          noteId: note.id,
          market: result.market.code,
          action: i.action,
          rationale: i.thesis,
          conviction: i.conviction,
          actionability: i.actionability,
          shareability: i.shareability,
          horizon: i.horizon,
        },
      });
    }
    return c.json({ note, ideas: rankIdeas(result.read.ideas), flagged: fab.flagged }, 201);
  } catch (err) {
    logger.error({ market: code, err: String(err) }, "api.desk.fail");
    return c.json({ error: String(err) }, 502);
  }
});

/** Run the global equity desk on one name → store an equity_note + recommendations. */
platform.post("/research/equity", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const ticker = String(b.ticker ?? "").trim();
  if (!ticker) return c.json({ error: "ticker is required (US-listed)" }, 400);
  try {
    const result = await runEquityDesk(ticker);
    const body = formatEquityNote(result);
    const fab = checkFabrication(body, result.dataContext);
    const tweet = await draftTweet(body, result.ledger);
    const note = await prisma.researchNote.create({
      data: { kind: "equity_note", title: `${result.entity} (${result.ticker}) equity desk`, body, draftTweet: tweet, status: "in_review" },
    });
    for (const i of rankEquityIdeas(result.read.ideas)) {
      await prisma.recommendation.create({
        data: {
          noteId: note.id,
          action: i.action,
          rationale: `${i.thesis} Read-through: ${i.readThrough}`,
          conviction: i.conviction,
          actionability: i.actionability,
          shareability: i.shareability,
          horizon: i.horizon,
        },
      });
    }
    return c.json({ note, ideas: rankEquityIdeas(result.read.ideas), flagged: fab.flagged }, 201);
  } catch (err) {
    logger.error({ ticker, err: String(err) }, "api.equity.fail");
    return c.json({ error: String(err) }, 502);
  }
});

// ── Research note detail + export (.md / .docx for manual posting) ────
platform.get("/research/notes/:id", async (c) => {
  const note = await prisma.researchNote.findUnique({
    where: { id: c.req.param("id") },
    include: { recommendations: true },
  });
  return note ? c.json(note) : c.json({ error: "not found" }, 404);
});

platform.get("/research/notes/:id/export", async (c) => {
  const note = await prisma.researchNote.findUnique({ where: { id: c.req.param("id") } });
  if (!note) return c.json({ error: "not found" }, 404);
  const format = c.req.query("format") === "docx" ? "docx" : "md";
  const filename = `${slugify(note.title)}.${format}`;

  if (format === "md") {
    return c.body(noteToMarkdown(note.title, note.body), 200, {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    });
  }
  const buf = await noteToDocx(note.title, note.body);
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
});

// ── Deep research (the v2 engine) ─────────────────────────────────────
/** Run a full deep-research report on any subject. Long-running (multi-minute). */
platform.post("/research/deep", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const subject = String(b.subject ?? "").trim();
  if (!subject) return c.json({ error: "subject is required" }, 400);
  try {
    const result = await deepResearch(subject, b.profile);
    const report = await storeResearchReport(result, b.region);
    return c.json({ report, findings: result.findings.length, flags: result.fabricationFlags }, 201);
  } catch (err) {
    logger.error({ subject, err: String(err) }, "api.research.deep.fail");
    return c.json({ error: String(err) }, 502);
  }
});

platform.get("/research/reports", async (c) => {
  const kind = c.req.query("kind");
  const reports = await prisma.researchReport.findMany({
    where: kind ? { kind: kind as never } : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return c.json(reports);
});

platform.get("/research/reports/:id", async (c) => {
  const report = await prisma.researchReport.findUnique({
    where: { id: c.req.param("id") },
    include: { findings: true },
  });
  return report ? c.json(report) : c.json({ error: "not found" }, 404);
});

platform.get("/research/reports/:id/export", async (c) => {
  const report = await prisma.researchReport.findUnique({ where: { id: c.req.param("id") } });
  if (!report) return c.json({ error: "not found" }, 404);
  const format = c.req.query("format") === "docx" ? "docx" : "md";
  const filename = `${slugify(report.title)}.${format}`;
  if (format === "md") {
    return c.body(noteToMarkdown(report.title, report.bodyMarkdown), 200, {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    });
  }
  const buf = await noteToDocx(report.title, report.bodyMarkdown);
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
});

// ── Advisory / PM (Piron portfolio manager) ───────────────────────────
platform.get("/advisory/plans", async (c) =>
  c.json(await prisma.allocationPlan.findMany({ orderBy: { createdAt: "desc" }, take: 50 })),
);

platform.post("/advisory/plan", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  try {
    const { plan, poolStateText, researchSubjects, costUsd } = await adviseAllocation(b.snapshot);
    const rec = await prisma.allocationPlan.create({
      data: {
        summary: plan.thesis,
        pools: plan as never, // full instrument-level plan (thesis, marketView, products, notes)
        crossPortfolioNotes: plan.crossPortfolioNotes,
        poolState: `Grounded in research: ${researchSubjects.join(", ") || "none"}\n\n${poolStateText}`.slice(0, 4000),
        costUsd,
        status: "draft",
      },
    });
    return c.json(rec, 201);
  } catch (err) {
    logger.error({ err: String(err) }, "api.advisory.plan.fail");
    return c.json({ error: String(err) }, 502);
  }
});

// ── Research desks (engine-backed deep-dives) ─────────────────────────
platform.get("/desks", (c) =>
  c.json({ equity: EQUITY_WATCHLIST, fixedIncome: FI_REGIONS, regions: FI_REGION_REPORTS }),
);

/** In-process guard so a sweep can't be double-started while one is running. */
const sweeping = { equity: false, fixed_income: false, regional_fi: false };

/**
 * Manually kick off a full desk sweep across the whole coverage universe. Runs in
 * the background (reports land as they finish; poll GET /research/reports). The two
 * desks are independent — starting one never blocks the other. The same sweeps also
 * run autonomously on a schedule (see GET /missions).
 */
platform.post("/desks/sweep", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const allowed = ["equity", "fixed_income", "regional_fi", "both"];
  const kind = allowed.includes(b.kind) ? b.kind : "both";
  const started: string[] = [];

  const kick = (which: "equity" | "fixed_income" | "regional_fi", fn: () => Promise<unknown>) => {
    if (sweeping[which]) return;
    sweeping[which] = true;
    started.push(which);
    void fn()
      .catch((err) => logger.error({ which, err: String(err) }, "api.desks.sweep.fail"))
      .finally(() => { sweeping[which] = false; });
  };

  if (kind === "equity" || kind === "both") kick("equity", sweepEquityDesk);
  if (kind === "fixed_income" || kind === "both") kick("fixed_income", sweepFixedIncomeDesk);
  if (kind === "regional_fi") kick("regional_fi", sweepRegionalFI);

  return c.json(
    { started, running: { ...sweeping }, universe: { equity: EQUITY_WATCHLIST.length, fixedIncome: FI_REGIONS.length, regions: FI_REGION_REPORTS.length } },
    202,
  );
});

platform.get("/desks/sweep", (c) => c.json({ running: { ...sweeping } }));

// ── Dynamic scout — self-directed coverage ────────────────────────────
platform.get("/scout/signals", async (c) => {
  const signals = await prisma.scoutSignal.findMany({ orderBy: [{ createdAt: "desc" }, { score: "desc" }], take: 60 });
  return c.json(signals);
});

let scouting = false;
platform.post("/scout/run", async (c) => {
  if (scouting) return c.json({ error: "a scout run is already in progress" }, 409);
  const b = await c.req.json().catch(() => ({}));
  scouting = true;
  // Background: harvest + select happen fast, but dispatched reports are multi-minute.
  void runScout({ dispatch: b.dispatch !== false, quota: Number(b.quota) || 3 })
    .catch((err) => logger.error({ err: String(err) }, "api.scout.run.fail"))
    .finally(() => { scouting = false; });
  return c.json({ started: true }, 202);
});
platform.get("/scout/run", (c) => c.json({ running: scouting }));

platform.post("/desks/run", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const kind = b.kind;
  try {
    if (kind === "regional_fi") {
      const reg = FI_REGION_REPORTS.find((r) => r.name === String(b.region ?? "").trim());
      if (!reg) return c.json({ error: `unknown region; see GET /api/desks (regions)` }, 400);
      return c.json(await runRegionalFIAlpha(reg), 201);
    }
    const subject = String(b.subject ?? "").trim();
    if (!subject || (kind !== "equity" && kind !== "fixed_income")) {
      return c.json({ error: "kind (equity|fixed_income|regional_fi) and subject/region are required" }, 400);
    }
    const report =
      kind === "equity" ? await runEquityDeepDive(subject, b.region) : await runSovereignDeepDive(subject, b.region);
    return c.json(report, 201);
  } catch (err) {
    logger.error({ err: String(err) }, "api.desks.run.fail");
    return c.json({ error: String(err) }, 502);
  }
});

// ── Missions (autonomy) ───────────────────────────────────────────────
platform.get("/missions", (c) =>
  c.json(missions.all().map((m) => ({ name: m.name, cron: m.cron, description: m.description }))),
);

platform.post("/missions/:name/run", async (c) => {
  const name = c.req.param("name");
  if (!missions.get(name)) return c.json({ error: "unknown mission" }, 404);
  try {
    await makeQueue("missions").add(name, {});
    return c.json({ queued: name }, 202);
  } catch (err) {
    logger.error({ name, err: String(err) }, "api.mission.enqueue.fail");
    return c.json({ error: String(err) }, 502);
  }
});
