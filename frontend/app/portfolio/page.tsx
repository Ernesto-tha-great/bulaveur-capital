"use client";
import { useState } from "react";
import { api, ADVISORY_TOPICS, type AllocationPlan, type PoolPlan } from "@/lib/api";
import { useApi, useMutation } from "@/components/hooks";
import { Running } from "@/components/Running";

export default function Portfolio() {
  const plans = useApi(() => api.plans());
  const advisory = useApi(() => api.advisory());
  const { pending, error, run } = useMutation();

  const [snapshot, setSnapshot] = useState("");
  const [topic, setTopic] = useState<string>("allocation");
  const [situation, setSituation] = useState("");

  async function generate() {
    const r = await run("plan", () => api.planAllocate(snapshot.trim() || undefined));
    if (r) plans.reload();
  }
  async function advise() {
    if (!situation.trim()) return;
    const r = await run("advise", () => api.advise(topic, situation.trim()));
    if (r) { setSituation(""); advisory.reload(); }
  }

  return (
    <div className="page-stack">
      <div className="page-head">
        <span className="eyebrow">Portfolio manager</span>
        <h1>Piron&apos;s allocation, managed.</h1>
        <p>
          Bulaveur acts as Piron&apos;s portfolio manager: it reads live pool state and market conditions and produces a
          playbook-compliant allocation plan per pool — reserve targets, sleeve weights, concrete actions, and the risks
          it&apos;s watching. Internal advisory, not published investment advice.
        </p>
      </div>

      {error && <div className="notice notice-error" role="alert"><div><strong>Action failed</strong><span>{error}</span></div></div>}

      <div className="card">
        <h3>Generate allocation plan</h3>
        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
          Uses live Piron pool state when connected. Optionally paste a manual snapshot to override or supplement it.
        </p>
        <label>Manual pool snapshot (optional)</label>
        <textarea
          value={snapshot}
          onChange={(e) => setSnapshot(e.target.value)}
          placeholder="e.g. Stable Yield: $4.2M NAV, 8% cash; Locked: $1.1M, 90-day WAL; Single Asset: $0.6M in T-bills…"
          disabled={!!pending}
        />
        <div style={{ marginTop: 12 }}>
          <button className="btn" disabled={!!pending} onClick={generate}>
            {pending === "plan" ? "Building plan…" : "Generate allocation plan"}
          </button>
        </div>
      </div>

      {pending === "plan" && <Running label="Portfolio manager working" note="Reading pool state + market backdrop and applying the fund-management playbook. Usually under a minute." />}

      <section className="section">
        <div className="section-head">
          <div><h2>Allocation plans</h2><p>Every plan Bulaveur has produced, newest first.</p></div>
        </div>
        {plans.loading && <p className="spinner">Loading…</p>}
        {!plans.loading && (plans.data?.length ?? 0) === 0 && <p className="muted">No plans yet — generate one above.</p>}
        <div className="grid" style={{ gap: 16 }}>
          {plans.data?.map((p) => <PlanCard key={p.id} plan={p} />)}
        </div>
      </section>

      <div className="divider" />

      <section className="section">
        <div className="section-head">
          <div><h2>Treasury advisory</h2><p>Quick reserves / allocation / treasury notes on a specific situation.</p></div>
        </div>
        <div className="card">
          <label>Topic</label>
          <select value={topic} onChange={(e) => setTopic(e.target.value)} disabled={!!pending} style={{ maxWidth: 260 }}>
            {ADVISORY_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <label>Situation</label>
          <textarea
            value={situation}
            onChange={(e) => setSituation(e.target.value)}
            placeholder="e.g. $2M stablecoin reserves; need 6 months runway liquid, rest 6–12m horizon"
            disabled={!!pending}
          />
          <div style={{ marginTop: 10 }}>
            <button className="btn ghost" disabled={!!pending || !situation.trim()} onClick={advise}>
              {pending === "advise" ? "Advising…" : "Get advisory note"}
            </button>
          </div>
        </div>
        {advisory.data?.map((n) => (
          <div key={n.id} className="card" style={{ marginTop: 12 }}>
            <div className="row between"><h3>{n.title}</h3><span className="badge">{n.topic}</span></div>
            <p className="pre" style={{ marginTop: 8 }}>{n.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function PlanCard({ plan }: { plan: AllocationPlan }) {
  return (
    <div className="card">
      <div className="row between">
        <h3>Allocation plan</h3>
        <span className="muted" style={{ fontSize: 12 }}>
          {new Date(plan.createdAt).toLocaleString()} · ${plan.costUsd.toFixed(3)}
        </span>
      </div>
      <p style={{ marginTop: 6 }}>{plan.summary}</p>

      <div className="grid cols-3" style={{ marginTop: 14 }}>
        {plan.pools.map((pool) => <PoolBlock key={pool.pool} pool={pool} />)}
      </div>

      {plan.crossPortfolioNotes && (
        <div style={{ marginTop: 14 }}>
          <div className="stat-label">Cross-portfolio</div>
          <p style={{ marginTop: 4 }}>{plan.crossPortfolioNotes}</p>
        </div>
      )}
    </div>
  );
}

function PoolBlock({ pool }: { pool: PoolPlan }) {
  return (
    <div className="card pool">
      <div className="pool-head">
        <h3>{pool.pool}</h3>
        <span className="reserve">{pool.reserveTargetPct}% reserve</span>
      </div>
      <div className="pool-body">
        <p className="muted" style={{ fontSize: 12 }}>{pool.investableSummary}</p>

        <h4>Targets</h4>
        <table>
          <tbody>
            {pool.targets.map((t, i) => (
              <tr key={i}>
                <td style={{ width: 52 }}><b>{t.targetPct}%</b></td>
                <td>{t.sleeve}<div className="muted" style={{ fontSize: 11.5 }}>{t.rationale}</div></td>
              </tr>
            ))}
          </tbody>
        </table>

        <h4>Actions</h4>
        <ul>{pool.actions.map((a, i) => <li key={i}>{a}</li>)}</ul>

        <h4>Risks</h4>
        <ul>{pool.risks.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </div>
    </div>
  );
}
