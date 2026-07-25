"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/components/hooks";

export default function Research() {
  const markets = useApi(() => api.markets());
  const notes = useApi(() => api.notes());
  const [market, setMarket] = useState("BR");
  const [ticker, setTicker] = useState("AAPL");
  const [running, setRunning] = useState<null | "desk" | "equity">(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function runDesk() {
    setRunning("desk");
    setMsg(null);
    try {
      const r = await api.runDesk(market);
      setMsg(`Desk ran: ${r.note.title}`);
      notes.reload();
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`);
    } finally {
      setRunning(null);
    }
  }

  async function runEquity() {
    setRunning("equity");
    setMsg(null);
    try {
      const r = await api.runEquity(ticker);
      setMsg(`Equity desk ran: ${r.note.title}`);
      notes.reload();
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`);
    } finally {
      setRunning(null);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Research</h1>
        <p>Global markets across two desks: emerging-markets fixed income (per market — govvies, T-bills, commercial paper, trade finance) and global equities. Every idea is grounded in real data, ranked by actionable × shareable, and carries a cross-asset read-through.</p>
      </div>

      <div className="grid cols-2">
        <div className="card">
          <h3>Fixed-income desk (EM)</h3>
          <label>Market</label>
          <select value={market} onChange={(e) => setMarket(e.target.value)}>
            {markets.data?.map((m) => (
              <option key={m.code} value={m.code}>
                {m.name} ({m.region})
              </option>
            ))}
          </select>
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={running !== null} onClick={runDesk}>
              {running === "desk" ? "Running desk…" : "Run desk"}
            </button>
          </div>
          <small>Grounded in FRED EM spreads + World Bank + local central-bank data.</small>
        </div>

        <div className="card">
          <h3>Equity desk (global)</h3>
          <label>Ticker (US-listed)</label>
          <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="AAPL" />
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={running !== null || !ticker} onClick={runEquity}>
              {running === "equity" ? "Analyzing…" : "Run equity desk"}
            </button>
          </div>
          <small>Grounded in SEC filed fundamentals; each idea includes a cross-asset read-through.</small>
        </div>
      </div>
      {msg && <p className={msg.startsWith("Error") ? "err" : "ok"} style={{ marginTop: 12 }}>{msg}</p>}
      <small className="muted">Both need the backend running with model keys (analysis on the cheap T1 tier).</small>

      <div className="divider" />
      <h2>Recent research notes</h2>
      {notes.loading && <p className="spinner">Loading…</p>}
      {notes.error && <p className="err">{notes.error}</p>}
      {notes.data?.length === 0 && <p className="muted">No notes yet — run a desk above.</p>}
      {notes.data?.map((n) => (
        <div key={n.id} className="card" style={{ marginBottom: 12 }}>
          <div className="row between">
            <h3>{n.title}</h3>
            <span className="badge">{n.status}</span>
          </div>
          <p className="pre">
            {n.body.slice(0, 600)}
            {n.body.length > 600 ? "…" : ""}
          </p>
          {n.recommendations && n.recommendations.length > 0 && (
            <div className="tag-row">
              {n.recommendations.map((r) => (
                <span key={r.id} className="badge blue">
                  {r.action.toUpperCase()} · conv {r.conviction} · act {r.actionability} · shr {r.shareability}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
