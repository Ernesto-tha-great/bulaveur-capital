"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/components/hooks";

export default function Research() {
  const markets = useApi(() => api.markets());
  const notes = useApi(() => api.notes());
  const [market, setMarket] = useState("BR");
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function runDesk() {
    setRunning(true);
    setMsg(null);
    try {
      const r = await api.runDesk(market);
      setMsg(`Desk ran: ${r.note.title}`);
      notes.reload();
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Fixed-Income Research</h1>
        <p>Per-market EM desks covering the full FI stack — govvies, T-bills, commercial paper, trade finance — grounded in free market data. Ideas ranked by actionable × shareable. (Equity desks: on the roadmap.)</p>
      </div>

      <div className="card">
        <div className="row between">
          <div className="row">
            <label style={{ margin: 0 }}>Market</label>
            <select style={{ width: 240 }} value={market} onChange={(e) => setMarket(e.target.value)}>
              {markets.data?.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name} ({m.region})
                </option>
              ))}
            </select>
          </div>
          <button className="btn" disabled={running} onClick={runDesk}>
            {running ? "Running desk…" : "Run desk"}
          </button>
        </div>
        {msg && <p className={msg.startsWith("Error") ? "err" : "ok"} style={{ marginTop: 10 }}>{msg}</p>}
        <small>Needs the backend with market data synced (`pnpm sync:data`) + model keys.</small>
      </div>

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
