import { Hono } from "hono";
import { cors } from "hono/cors";
import { resolveApproval } from "../core/approval/approval";
import { prisma } from "../core/db";
import { fundraising } from "./routes/fundraising";
import { platform } from "./routes/platform";

/**
 * HTTP surface: health + the API the console consumes (mounted at /api). Research
 * is delivered ON the frontend (article + draft tweet + .md/.docx export) rather
 * than auto-published to social channels. A lightweight review/approval status
 * remains for artifacts that want a human sign-off.
 */
export const app = new Hono();

// CORS for the console frontend (set FRONTEND_ORIGIN to lock it down).
app.use("/api/*", cors({ origin: process.env.FRONTEND_ORIGIN ?? "*" }));

app.get("/health", (c) => c.json({ ok: true, service: "bulaveur-capital", ts: Date.now() }));

// Fundraising: opportunities, intake, applications, decks, uploads, advisory.
app.route("/api", fundraising);
// Platform: research desks, equity, market data, missions, exports, overview.
app.route("/api", platform);

// Review gate (no publishing) — resolve an approval item's decision.
app.get("/approvals/:id", async (c) => {
  const item = await prisma.approvalItem.findUnique({ where: { id: c.req.param("id") } });
  return item ? c.json(item) : c.json({ error: "not found" }, 404);
});

app.post("/approvals/:id/:decision", async (c) => {
  const id = c.req.param("id");
  const decision = c.req.param("decision");
  if (decision !== "approved" && decision !== "rejected") {
    return c.json({ error: "decision must be approved|rejected" }, 400);
  }
  const item = await prisma.approvalItem.findUnique({ where: { id } });
  if (!item) return c.json({ error: "not found" }, 404);
  const updated = await resolveApproval(id, decision, "human");
  return c.json(updated);
});
