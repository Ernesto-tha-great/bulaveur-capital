import { Cron } from "croner";
import { logger } from "../logger";
import type { MissionRegistry } from "./scheduler";

/**
 * In-process cron scheduler. Runs the autonomous missions on their cron cadence
 * directly in this process — no Redis / BullMQ required — so the fund operates
 * itself on a single service. An overlap guard skips a fire if the same mission is
 * still running (research sweeps are long). For horizontal scale, split a dedicated
 * worker and use the BullMQ scheduler instead.
 */
export function startInProcessScheduler(registry: MissionRegistry): Cron[] {
  const running = new Set<string>();
  const jobs = registry.all().map((m) =>
    new Cron(m.cron, { name: m.name, timezone: "UTC", protect: true }, async () => {
      if (running.has(m.name)) {
        logger.warn({ mission: m.name }, "mission.skip.overlap");
        return;
      }
      running.add(m.name);
      logger.info({ mission: m.name }, "mission.start");
      try {
        await m.run({ runId: `${m.name}-${Date.now()}` });
        logger.info({ mission: m.name }, "mission.done");
      } catch (err) {
        logger.error({ mission: m.name, err: String(err) }, "mission.fail");
      } finally {
        running.delete(m.name);
      }
    }),
  );
  logger.info({ missions: jobs.length }, "inproc-scheduler.started");
  return jobs;
}

/** Run a single mission now, in-process (for the manual trigger path, no Redis). */
export function runMissionNow(registry: MissionRegistry, name: string): boolean {
  const m = registry.get(name);
  if (!m) return false;
  // missions record their own runs internally; fire-and-forget.
  void m.run({ runId: `${name}-manual-${Date.now()}` }).catch((err) =>
    logger.error({ mission: name, err: String(err) }, "mission.manual.fail"),
  );
  return true;
}
