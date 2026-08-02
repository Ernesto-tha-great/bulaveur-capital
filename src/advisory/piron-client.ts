import { getJson } from "../sources/http";
import { logger } from "../core/logger";

/**
 * Live Piron pool data for the portfolio manager. Reads the Piron backend API
 * (set PIRON_API_URL, e.g. http://localhost:3008 or the deployed API). Returns null
 * when unconfigured/unreachable, so the PM can fall back to a supplied snapshot.
 */
const BASE = process.env.PIRON_API_URL;

export interface PironState {
  pools: unknown;
  metrics?: unknown;
}

export async function fetchPironState(): Promise<PironState | null> {
  if (!BASE) return null;
  try {
    const pools = await getJson<unknown>(`${BASE}/api/v1/pools`, { timeoutMs: 10_000 });
    const metrics = await getJson<unknown>(`${BASE}/api/v1/platform/metrics`, { timeoutMs: 10_000 }).catch(() => undefined);
    return { pools, metrics };
  } catch (e) {
    logger.warn({ err: String(e) }, "piron.fetch.fail");
    return null;
  }
}

/** Render live or supplied pool state as text for the PM's grounding context. */
export function formatPironState(state: PironState | null, manual?: string): string {
  if (manual && manual.trim()) return manual.trim();
  if (!state) return "No live pool data (PIRON_API_URL unset). Provide a pool snapshot to ground the plan.";
  return `Live Piron pools:\n${JSON.stringify(state.pools).slice(0, 6000)}\n\nPlatform metrics:\n${JSON.stringify(state.metrics ?? {}).slice(0, 2000)}`;
}
