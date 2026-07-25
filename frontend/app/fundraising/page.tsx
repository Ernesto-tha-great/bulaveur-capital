"use client";
import { useState } from "react";
import Link from "next/link";
import { api, FUNDING_KINDS } from "@/lib/api";
import { useApi } from "@/components/hooks";

export default function Fundraising() {
  const opps = useApi(() => api.opportunities());
  const [form, setForm] = useState({ name: "", funder: "", kind: "grant" });
  const [busy, setBusy] = useState(false);
  const [scoutBusy, setScoutBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setMsg(null);
    try {
      await api.createOpportunity(form);
      setForm({ name: "", funder: "", kind: "grant" });
      opps.reload();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function scout() {
    setScoutBusy(true);
    setMsg(null);
    try {
      const r = await api.scout();
      setMsg(`Scouted ${r.total}; added ${r.created} new.`);
      opps.reload();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setScoutBusy(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div className="row between">
          <h1>Fundraising</h1>
          <button className="btn ghost" disabled={scoutBusy} onClick={scout}>
            {scoutBusy ? "Scouting…" : "Auto-scout funders"}
          </button>
        </div>
        <p>Raise capital for Piron: scout funders, capture their forms, build tailored applications, and design a bespoke deck for each.</p>
      </div>
      {msg && <p className="ok">{msg}</p>}

      <div className="grid cols-2">
        <div className="card">
          <h3>New opportunity</h3>
          <label>Name</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Arbitrum Grants — Q3" />
          <label>Funder</label>
          <input value={form.funder} onChange={(e) => setForm({ ...form, funder: e.target.value })} placeholder="Arbitrum Foundation" />
          <label>Kind</label>
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            {FUNDING_KINDS.map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={busy || !form.name || !form.funder} onClick={create}>
              {busy ? "Creating…" : "Create"}
            </button>
          </div>
        </div>

        <div className="card">
          <h3>Pipeline</h3>
          {opps.loading && <p className="spinner">Loading…</p>}
          {opps.error && <p className="err">{opps.error}</p>}
          {opps.data?.length === 0 && <p className="muted">No opportunities yet — create one or auto-scout.</p>}
          {opps.data?.map((o) => (
            <div key={o.id} className="list-item">
              <div className="row between">
                <Link href={`/fundraising/${o.id}`}>
                  <strong>{o.name}</strong>
                </Link>
                <span className="badge">{o.status}</span>
              </div>
              <small>
                {o.funder} · {o.kind}
                {o.amount ? ` · ${o.amount}` : ""}
              </small>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
