import { serve } from "@hono/node-server";
import { env } from "./core/config/env";
import { logger } from "./core/logger";
import { startInProcessScheduler } from "./core/schedule/inproc";
import { missions } from "./missions/index";
import { app } from "./server/app";

/**
 * Process entrypoint. Starts the HTTP server and — unless disabled — the in-process
 * cron scheduler, so the fund operates itself on a single service with no Redis.
 * Set SCHEDULER=off to run API-only (e.g. a separate worker service owns autonomy).
 */
async function main() {
  const schedulerOn = (process.env.SCHEDULER ?? "on").toLowerCase() !== "off";
  const jobs = schedulerOn ? startInProcessScheduler(missions) : [];
  if (!schedulerOn) logger.info("scheduler disabled (SCHEDULER=off) — API only");

  serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    logger.info({ port: info.port, env: env.NODE_ENV, scheduler: schedulerOn }, "bulaveur-capital up");
  });

  const shutdown = () => {
    logger.info("shutting down…");
    for (const j of jobs) j.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  logger.error({ err: String(err) }, "fatal");
  process.exit(1);
});
