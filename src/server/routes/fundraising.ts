import { Hono } from "hono";
import type { FundingKind } from "@prisma/client";
import { prisma } from "../../core/db";
import { logger } from "../../core/logger";
import { cached } from "../../core/cache/cache";
import { parseOpportunityForm, type FormField } from "../../fundraising/intake";
import { buildApplication } from "../../fundraising/application-builder";
import { designDeck } from "../../fundraising/deck";
import { adviseTreasury, formatAdvisory, type AdvisoryTopic } from "../../advisory/advisory";
import { discoverAndStore } from "../../fundraising/discovery";
import { researchFunder } from "../../fundraising/funder-research";
import { transcribeScreenshots } from "../../fundraising/vision";
import { extractPdfTextFromBase64, extractPdfTextFromUrl } from "../../fundraising/pdf";
import type { FunderArchetype } from "../../fundraising/storyteller";

/**
 * The fundraising API the frontend consumes (mounted at /api). Flow: create an
 * opportunity → intake its form (link + screenshot text) → build a tailored
 * application and design a bespoke deck → review + approve. See docs/API.md.
 */
export const fundraising = new Hono();

const FUNDING_KINDS: FundingKind[] = ["grant", "ecosystem", "investment", "accelerator", "angel"];
const ARCHETYPES: FunderArchetype[] = ["ecosystem_grant", "rwa_fund", "category_vc", "angel"];
const TOPICS: AdvisoryTopic[] = ["reserves", "allocation", "treasury"];

// ── Opportunities ─────────────────────────────────────────────────────
fundraising.get("/opportunities", async (c) => {
  const items = await prisma.fundingOpportunity.findMany({ orderBy: { createdAt: "desc" } });
  return c.json(items);
});

fundraising.post("/opportunities", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b.name || !b.funder || !FUNDING_KINDS.includes(b.kind)) {
    return c.json({ error: `name, funder, and kind (${FUNDING_KINDS.join("|")}) are required` }, 400);
  }
  const opp = await prisma.fundingOpportunity.create({
    data: {
      name: b.name,
      funder: b.funder,
      kind: b.kind,
      url: b.url ?? null,
      amount: b.amount ?? null,
      deadline: b.deadline ? new Date(b.deadline) : null,
      priorities: b.priorities ?? null,
      status: "scouted",
    },
  });
  return c.json(opp, 201);
});

// Research a funder (thesis, focus, notable investments) to tailor pitches/apps.
fundraising.post("/funder-research", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const funder = String(b.funder ?? "").trim();
  if (!funder) return c.json({ error: "funder is required" }, 400);
  try {
    const profile = await researchFunder(funder);
    return c.json({ funder, profile });
  } catch (err) {
    logger.error({ funder, err: String(err) }, "api.funder-research.fail");
    return c.json({ error: String(err) }, 502);
  }
});

// Auto-scout funding opportunities for Piron → adds `scouted` opportunities.
fundraising.post("/discovery/scout", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  try {
    const res = await discoverAndStore(b.focus);
    return c.json(res, 201);
  } catch (err) {
    logger.error({ err: String(err) }, "api.discovery.fail");
    return c.json({ error: String(err) }, 502);
  }
});

fundraising.get("/opportunities/:id", async (c) => {
  const opp = await prisma.fundingOpportunity.findUnique({
    where: { id: c.req.param("id") },
    include: { applications: true, decks: true },
  });
  return opp ? c.json(opp) : c.json({ error: "not found" }, 404);
});

// ── Intake: form link + screenshot text → structured fields ───────────
fundraising.post("/opportunities/:id/intake", async (c) => {
  const id = c.req.param("id");
  const opp = await prisma.fundingOpportunity.findUnique({ where: { id } });
  if (!opp) return c.json({ error: "not found" }, 404);
  const b = await c.req.json().catch(() => ({}));
  // Vision path: transcribe uploaded field screenshots, else use provided formText.
  let formText: string | undefined = b.formText;
  if (!formText && Array.isArray(b.images) && b.images.length > 0) {
    try {
      formText = await transcribeScreenshots(b.images);
    } catch (err) {
      logger.error({ id, err: String(err) }, "api.intake.vision.fail");
      return c.json({ error: `vision transcription failed: ${String(err)}` }, 502);
    }
  }
  if (!formText) return c.json({ error: "provide formText, or images (field screenshots as URLs/data URIs)" }, 400);

  try {
    const intake = await parseOpportunityForm({ url: b.url ?? opp.url ?? undefined, formText });
    const updated = await prisma.fundingOpportunity.update({
      where: { id },
      data: {
        fields: intake.fields as never,
        priorities: intake.priorities ?? opp.priorities,
        amount: intake.amount ?? opp.amount,
        status: "drafting",
      },
    });
    return c.json({ opportunity: updated, fields: intake.fields });
  } catch (err) {
    logger.error({ id, err: String(err) }, "api.intake.fail");
    return c.json({ error: String(err) }, 502);
  }
});

// ── Build a tailored application ──────────────────────────────────────
fundraising.post("/opportunities/:id/application", async (c) => {
  const id = c.req.param("id");
  const opp = await prisma.fundingOpportunity.findUnique({ where: { id } });
  if (!opp) return c.json({ error: "not found" }, 404);
  const b = await c.req.json().catch(() => ({}));
  const archetype = b.archetype as FunderArchetype;
  if (!ARCHETYPES.includes(archetype)) return c.json({ error: `archetype must be one of ${ARCHETYPES.join("|")}` }, 400);
  const fields = (opp.fields as unknown as FormField[] | null) ?? [];
  if (fields.length === 0) return c.json({ error: "no fields — run /intake first" }, 400);

  try {
    const funderContext = await researchFunder(opp.funder);
    const built = await buildApplication({ funder: opp.funder, archetype, fields, priorities: opp.priorities ?? undefined, funderContext });
    const app = await prisma.fundingApplication.create({
      data: { opportunityId: id, archetype, content: built.content, answers: built.answers as never, status: "in_review" },
    });
    await prisma.fundingOpportunity.update({ where: { id }, data: { status: "in_review" } });
    return c.json({ application: app, flagged: built.flagged }, 201);
  } catch (err) {
    logger.error({ id, err: String(err) }, "api.application.fail");
    return c.json({ error: String(err) }, 502);
  }
});

// ── Design / fetch a deck ─────────────────────────────────────────────
fundraising.post("/opportunities/:id/deck", async (c) => {
  const id = c.req.param("id");
  const opp = await prisma.fundingOpportunity.findUnique({ where: { id } });
  if (!opp) return c.json({ error: "not found" }, 404);
  const b = await c.req.json().catch(() => ({}));
  const archetype = b.archetype as FunderArchetype;
  if (!ARCHETYPES.includes(archetype)) return c.json({ error: `archetype must be one of ${ARCHETYPES.join("|")}` }, 400);
  const fresh = c.req.query("fresh") === "1";

  try {
    const reference = (await prisma.deckAsset.findFirst({ orderBy: { createdAt: "desc" } }))?.extractedText ?? undefined;
    // Cache the expensive frontier design keyed by opportunity + archetype (bypass with ?fresh=1).
    const content = fresh
      ? (await designDeck({ funder: opp.funder, archetype, reference })).deck
      : await cached(`deck:${id}:${archetype}`, 3600, async () => (await designDeck({ funder: opp.funder, archetype, reference })).deck);
    const deck = await prisma.deck.create({
      data: { opportunityId: id, title: content.title, audience: opp.funder, slides: content.slides as never, status: "in_review" },
    });
    return c.json(deck, 201);
  } catch (err) {
    logger.error({ id, err: String(err) }, "api.deck.fail");
    return c.json({ error: String(err) }, 502);
  }
});

fundraising.get("/opportunities/:id/deck", async (c) => {
  const deck = await prisma.deck.findFirst({
    where: { opportunityId: c.req.param("id") },
    orderBy: { createdAt: "desc" },
  });
  return deck ? c.json(deck) : c.json({ error: "no deck yet" }, 404);
});

// ── Upload the current deck / brand asset (reference grounding) ────────
fundraising.post("/decks/upload", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  if (!b.label || !b.kind) return c.json({ error: "label and kind are required" }, 400);

  // Extract text from an uploaded PDF (base64) or a PDF URL, to ground new designs.
  let extractedText: string | undefined = b.extractedText;
  try {
    if (!extractedText && b.pdfBase64) extractedText = await extractPdfTextFromBase64(b.pdfBase64);
    else if (!extractedText && typeof b.url === "string" && b.url.toLowerCase().endsWith(".pdf")) {
      extractedText = await extractPdfTextFromUrl(b.url);
    }
  } catch (err) {
    logger.warn({ err: String(err) }, "api.deckupload.pdf.fail");
  }

  const asset = await prisma.deckAsset.create({
    data: { label: b.label, kind: b.kind, url: b.url ?? null, extractedText: extractedText ?? null, metadata: b.metadata ?? undefined },
  });
  return c.json(asset, 201);
});

// ── Advisory (reserves / allocation / treasury) ───────────────────────
fundraising.get("/advisory", async (c) => {
  const items = await prisma.advisoryNote.findMany({ orderBy: { createdAt: "desc" } });
  return c.json(items);
});

fundraising.post("/advisory", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const topic = b.topic as AdvisoryTopic;
  if (!TOPICS.includes(topic) || !b.situation) {
    return c.json({ error: `topic (${TOPICS.join("|")}) and situation are required` }, 400);
  }
  try {
    const res = await adviseTreasury({ topic, situation: b.situation });
    const note = await prisma.advisoryNote.create({
      data: { topic, title: `Treasury advisory: ${topic}`, body: formatAdvisory(res.allocation), data: res.allocation as never, status: "draft" },
    });
    return c.json(note, 201);
  } catch (err) {
    logger.error({ err: String(err) }, "api.advisory.fail");
    return c.json({ error: String(err) }, 502);
  }
});
