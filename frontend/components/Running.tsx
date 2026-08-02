"use client";
import { useElapsed } from "./hooks";

/**
 * Progress affordance for the multi-minute generative actions. An indeterminate
 * bar plus an elapsed timer and an honest duration estimate, so a long run reads
 * as "working" rather than a frozen button.
 */
export function Running({ label, note }: { label: string; note?: string }) {
  const secs = useElapsed(true);
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  return (
    <div className="running" role="status" aria-live="polite">
      <div className="running-head">
        <span className="running-label">{label}</span>
        <span className="running-time mono">{mm}:{ss}</span>
      </div>
      <div className="running-bar" aria-hidden="true"><i /></div>
      <span className="running-note">{note ?? "This runs live against free sources and can take 1–3 minutes. You can leave this open."}</span>
    </div>
  );
}
