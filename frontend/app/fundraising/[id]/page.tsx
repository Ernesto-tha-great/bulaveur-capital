"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api, FUNDER_ARCHETYPES } from "@/lib/api";
import { useApi } from "@/components/hooks";

interface Field {
  label: string;
  type?: string;
  required?: boolean;
  limit?: string;
}

export default function OpportunityDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const opp = useApi(() => api.opportunity(id), [id]);
  const [formText, setFormText] = useState("");
  const [archetype, setArchetype] = useState("ecosystem_grant");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [funderProfile, setFunderProfile] = useState<string | null>(null);

  async function run(action: string, fn: () => Promise<unknown>) {
    setBusy(action);
    setMsg(null);
    try {
      await fn();
      opp.reload();
      setMsg(`${action} done.`);
    } catch (e) {
      setMsg(`${action} error: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }

  async function researchFunder(funder: string) {
    setBusy("Funder research");
    setMsg(null);
    try {
      const r = await api.funderResearch(funder);
      setFunderProfile(r.profile || "No public profile found for this funder.");
    } catch (e) {
      setMsg(`Funder research error: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  }

  if (opp.loading) return <p className="spinner">Loading…</p>;
  if (opp.error) return <p className="err">{opp.error}</p>;

  const o = opp.data;
  const fields: Field[] = Array.isArray(o?.fields) ? (o.fields as Field[]) : [];
  const deck = o?.decks?.[0];
  const app = o?.applications?.[0];

  return (
    <div>
      <div className="page-head">
        <Link href="/fundraising" className="muted">← Fundraising</Link>
        <div className="row between" style={{ marginTop: 8 }}>
          <h1>{o?.name}</h1>
          <span className="badge">{o?.status}</span>
        </div>
        <p className="muted">
          {o?.funder} · {o?.kind}
          {o?.amount ? ` · ${o.amount}` : ""}
          {o?.url ? (
            <>
              {" · "}
              <a href={o.url} target="_blank" rel="noreferrer">form ↗</a>
            </>
          ) : null}
        </p>
        {o?.priorities && (
          <p>
            <strong>Angle:</strong> {o.priorities}
          </p>
        )}
      </div>
      {msg && <p className={msg.includes("error") ? "err" : "ok"}>{msg}</p>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row between">
          <h3>Funder intel</h3>
          <button
            className="btn ghost small"
            disabled={!!busy || !o?.funder}
            onClick={() => o?.funder && researchFunder(o.funder)}
          >
            {busy === "Funder research" ? "Researching…" : funderProfile ? "Refresh" : "Research funder"}
          </button>
        </div>
        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
          A live profile of {o?.funder} from free sources. The application builder folds this in automatically — this is
          just so you can see and sanity-check the angle.
        </p>
        {funderProfile && <p className="pre" style={{ marginTop: 10 }}>{funderProfile}</p>}
      </div>

      <div className="card">
        <h3>1 · Intake the form</h3>
        <p className="muted">
          Paste the form&apos;s page text and field labels. (Screenshots go through the API&apos;s <span className="mono">images</span> field for vision transcription.)
        </p>
        <textarea value={formText} onChange={(e) => setFormText(e.target.value)} placeholder="Paste form fields here…" />
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn" disabled={!!busy || !formText} onClick={() => run("Intake", () => api.intake(id, { formText }))}>
            {busy === "Intake" ? "Reading…" : "Parse fields"}
          </button>
        </div>
        {fields.length > 0 && (
          <div className="tag-row">
            {fields.map((f, i) => (
              <span key={i} className="badge">
                {f.label}
                {f.required ? " *" : ""}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="divider" />
      <div className="row">
        <label style={{ margin: 0 }}>Funder archetype</label>
        <select style={{ width: 220 }} value={archetype} onChange={(e) => setArchetype(e.target.value)}>
          {FUNDER_ARCHETYPES.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      </div>

      <div className="grid cols-2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>2 · Build application</h3>
          <p className="muted">Field-by-field, tailored, grounded, jargon-checked.</p>
          <button className="btn" disabled={!!busy || fields.length === 0} onClick={() => run("Application", () => api.buildApplication(id, archetype))}>
            {busy === "Application" ? "Writing…" : "Build application"}
          </button>
          {fields.length === 0 && <small> Intake the form first.</small>}
          {app && (
            <p className="pre" style={{ marginTop: 12 }}>
              {app.content.slice(0, 900)}
              {app.content.length > 900 ? "…" : ""}
            </p>
          )}
        </div>

        <div className="card">
          <h3>3 · Design deck</h3>
          <p className="muted">A bespoke, story-led deck for this funder.</p>
          <button className="btn" disabled={!!busy} onClick={() => run("Deck", () => api.designDeck(id, archetype))}>
            {busy === "Deck" ? "Designing…" : "Design deck"}
          </button>
          {deck && (
            <div style={{ marginTop: 12 }}>
              <strong>{deck.title}</strong>
              {deck.slides?.map((s) => (
                <div key={s.n} className="list-item">
                  <strong>
                    {s.n}. {s.title}
                  </strong>
                  <div className="muted">{s.body}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
