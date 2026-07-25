"use client";
import { useState } from "react";
import { api, ADVISORY_TOPICS } from "@/lib/api";
import { useApi } from "@/components/hooks";

export default function Advisory() {
  const list = useApi(() => api.advisory());
  const [topic, setTopic] = useState<string>("allocation");
  const [situation, setSituation] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      await api.advise(topic, situation);
      setSituation("");
      list.reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <h1>Treasury Advisory</h1>
        <p>Reserves &amp; allocation guidance for Piron, grounded in the same EM market data the desks produce. Internal advisory — not published investment advice.</p>
      </div>

      <div className="card">
        <label>Topic</label>
        <select value={topic} onChange={(e) => setTopic(e.target.value)}>
          {ADVISORY_TOPICS.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <label>Situation</label>
        <textarea
          value={situation}
          onChange={(e) => setSituation(e.target.value)}
          placeholder="e.g. $2M stablecoin reserves; need 6 months runway liquid, rest 6–12m horizon"
        />
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" disabled={busy || !situation} onClick={submit}>
            {busy ? "Advising…" : "Get advice"}
          </button>
          {err && <span className="err">{err}</span>}
        </div>
      </div>

      <div className="divider" />
      <h2>Advisory notes</h2>
      {list.loading && <p className="spinner">Loading…</p>}
      {list.data?.length === 0 && <p className="muted">No advisory notes yet.</p>}
      {list.data?.map((n) => (
        <div key={n.id} className="card" style={{ marginBottom: 12 }}>
          <div className="row between">
            <h3>{n.title}</h3>
            <span className="badge">{n.topic}</span>
          </div>
          <p className="pre">{n.body}</p>
        </div>
      ))}
    </div>
  );
}
