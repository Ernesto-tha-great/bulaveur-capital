import { serve } from "@hono/node-server";
import { env } from "../core/config/env";
import { logger } from "../core/logger";
import { app } from "./app";

/**
 * Server-only entrypoint — the API (health + /api) without the BullMQ scheduler /
 * worker, so it runs against just Postgres (no Redis). This is what the console
 * talks to; the on-demand research / advisory / fundraising endpoints don't need a
 * queue. Use `pnpm dev` / `pnpm start` for the full always-on process with missions.
 */
serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  logger.info({ port: info.port, env: env.NODE_ENV }, "bulaveur-capital API up (server-only)");
});
