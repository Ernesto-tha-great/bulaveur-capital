"use client";
import { useState } from "react";
import { api, type ResearchNote } from "@/lib/api";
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
        <NoteCard key={n.id} note={n} />
      ))}
    </div>
  );
}

function NoteCard({ note }: { note: ResearchNote }) {
  const [copied, setCopied] = useState(false);
  async function copyTweet() {
    if (!note.draftTweet) return;
    await navigator.clipboard.writeText(note.draftTweet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="row between">
        <h3>{note.title}</h3>
        <span className="badge">{note.status}</span>
      </div>
      <p className="pre">
        {note.body.slice(0, 700)}
        {note.body.length > 700 ? "…" : ""}
      </p>
      {note.recommendations && note.recommendations.length > 0 && (
        <div className="tag-row">
          {note.recommendations.map((r) => (
            <span key={r.id} className="badge blue">
              {r.action.toUpperCase()} · conv {r.conviction} · act {r.actionability} · shr {r.shareability}
            </span>
          ))}
        </div>
      )}
      {note.draftTweet && (
        <div style={{ marginTop: 12 }}>
          <div className="stat-label">Draft tweet (copy &amp; post manually)</div>
          <div className="pre" style={{ marginTop: 4 }}>{note.draftTweet}</div>
        </div>
      )}
      <div className="row" style={{ marginTop: 12, gap: 8 }}>
        {note.draftTweet && (
          <button className="btn small" onClick={copyTweet}>{copied ? "Copied ✓" : "Copy tweet"}</button>
        )}
        <a className="btn ghost small" href={api.exportUrl(note.id, "md")}>Download .md</a>
        <a className="btn ghost small" href={api.exportUrl(note.id, "docx")}>Download .docx</a>
      </div>
    </div>
  );
}
