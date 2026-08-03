"use client";
import type { EquitySignal } from "@/lib/api";

/**
 * Equity alt-data signal panel — the quant-desk read: a net sentiment score,
 * estimate-revision direction, the most telling statements (with stance), catalysts,
 * and relationship signals. Renders only for equity reports that carry a signal.
 */
const REVISION: Record<string, { label: string; cls: string }> = {
  up: { label: "↑ upward", cls: "good" },
  flat: { label: "→ flat", cls: "flat" },
  down: { label: "↓ downward", cls: "bad" },
};

export function SignalPanel({ signal }: { signal: EquitySignal }) {
  const score = Math.max(-100, Math.min(100, signal.sentimentScore));
  const pct = (score + 100) / 2; // 0..100 across the bar
  return (
    <section className="signal" aria-label="Alt-data signal">
      <div className="signal-head">
        <span className="exhibits-head" style={{ margin: 0 }}>Alt-data signal</span>
        <span className={`signal-badge ${signal.sentimentLabel}`}>{signal.sentimentLabel}</span>
      </div>

      <div className="signal-meter">
        <div className="signal-scale"><span>bearish</span><span>neutral</span><span>bullish</span></div>
        <div className="signal-track"><i style={{ left: `${pct}%` }} /></div>
        <div className="signal-row">
          <span>Net sentiment <b>{score > 0 ? `+${score}` : score}</b></span>
          <span>Est. revisions <b className={`rev ${REVISION[signal.estimateRevisionRisk]?.cls}`}>{REVISION[signal.estimateRevisionRisk]?.label}</b></span>
        </div>
      </div>

      {signal.momentum && <p className="signal-momentum">{signal.momentum}</p>}

      {signal.statements.length > 0 && (
        <div className="signal-block">
          <h4>What they&apos;re saying</h4>
          {signal.statements.map((s, i) => (
            <div key={i} className="signal-stmt">
              <span className={`dot ${s.stance}`} aria-hidden="true" />
              <div>
                <div className="signal-who">{s.speaker}</div>
                <div className="signal-gist">&ldquo;{s.gist}&rdquo;</div>
                <div className="signal-read">{s.readThrough}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {signal.catalysts.length > 0 && (
        <div className="signal-block">
          <h4>Catalysts</h4>
          <ul>{signal.catalysts.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}
      {signal.relationshipSignals.length > 0 && (
        <div className="signal-block">
          <h4>Relationship signals</h4>
          <ul>{signal.relationshipSignals.map((c, i) => <li key={i}>{c}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
