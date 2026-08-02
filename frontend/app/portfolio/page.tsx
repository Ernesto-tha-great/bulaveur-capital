"use client";
import { useState } from "react";
import { api, type AllocationPlan, type ProductPlan, type Position } from "@/lib/api";
import { useApi, useMutation } from "@/components/hooks";
import { Running } from "@/components/Running";

const PRODUCT_BACKEND: Record<string, string> = {
  "Flexible Yield": "Stable Yield",
  "Fixed Yield": "Locked",
  "Term Deals": "Single Asset",
};

export default function Portfolio() {
  const plans = useApi(() => api.plans());
  const { pending, error, run } = useMutation();
  const [snapshot, setSnapshot] = useState("");
  const [open, setOpen] = useState(false);

  async function generate() {
    const r = await run("plan", () => api.planAllocate(snapshot.trim() || undefined));
    if (r) plans.reload();
  }

  const latest = plans.data?.[0];
  const history = plans.data?.slice(1) ?? [];

  return (
    <div className="page-stack">
      <div className="page-head">
        <div className="row between">
          <div>
            <span className="eyebrow">Portfolio manager</span>
            <h1>Piron&apos;s book, built from the research.</h1>
          </div>
          <button className="btn" disabled={!!pending} onClick={generate}>
            {pending === "plan" ? "Rebuilding…" : "Rebuild the book"}
          </button>
        </div>
        <p>
          Bulaveur reads the desks&apos; latest sovereign &amp; money-market reports — actual country T-bill yields,
          tenors, and credit views — and constructs an instrument-level allocation across Piron&apos;s three products,
          within the fund-management playbook. It also rebuilds itself daily. Internal advisory, not investment advice.
        </p>
        <button className="btn ghost small" onClick={() => setOpen(!open)}>
          {open ? "Hide" : "Add a manual pool snapshot"}
        </button>
        {open && (
          <div className="card" style={{ marginTop: 10 }}>
            <label>Manual pool snapshot (optional — NAV, reserves, withdrawal queue, maturities)</label>
            <textarea
              value={snapshot}
              onChange={(e) => setSnapshot(e.target.value)}
              placeholder="e.g. Flexible Yield: $4.2M NAV, 8% cash, light withdrawal queue; Fixed Yield: 90d tier $1.1M; Term Deals: $0.6M dry powder…"
              disabled={!!pending}
            />
          </div>
        )}
      </div>

      {error && <div className="notice notice-error" role="alert"><div><strong>Rebuild failed</strong><span>{error}</span></div></div>}
      {pending === "plan" && <Running label="Portfolio manager working" note="Reading the research digest + rates backdrop and constructing the instrument-level book. Usually under a minute." />}

      {plans.loading && <p className="spinner">Loading…</p>}
      {!plans.loading && !latest && <p className="muted">No book yet — run the desks, then rebuild the book.</p>}

      {latest && <PlanView plan={latest} current />}

      {history.length > 0 && (
        <section className="section">
          <div className="section-head"><div><h2>Prior books</h2><p>Earlier allocation runs.</p></div></div>
          <div className="service-list">
            {history.map((p) => (
              <details key={p.id} className="plan-prior">
                <summary>
                  <span>{new Date(p.createdAt).toLocaleString()}</span>
                  <span className="muted">{p.pools?.products?.length ?? 0} products · ${p.costUsd.toFixed(3)}</span>
                </summary>
                <div style={{ padding: "4px 14px 16px" }}><PlanView plan={p} /></div>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PlanView({ plan, current }: { plan: AllocationPlan; current?: boolean }) {
  const body = plan.pools;
  if (!body?.products) return <p className="muted">This plan predates the instrument-level format.</p>;
  return (
    <div className="plan">
      {current && (
        <div className="plan-meta">
          <span className="badge green">Current book</span>
          <span className="muted">{new Date(plan.createdAt).toLocaleString()} · ${plan.costUsd.toFixed(3)}</span>
        </div>
      )}
      <div className="thesis">
        <div className="stat-label">Thesis</div>
        <p>{body.thesis}</p>
        <div className="stat-label" style={{ marginTop: 12 }}>Market view</div>
        <p>{body.marketView}</p>
      </div>

      <div className="grid" style={{ gap: 16, marginTop: 16 }}>
        {body.products.map((pr) => <ProductBlock key={pr.product} pr={pr} />)}
      </div>

      {body.crossPortfolioNotes && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="stat-label">Cross-portfolio</div>
          <p style={{ marginTop: 4 }}>{body.crossPortfolioNotes}</p>
        </div>
      )}
    </div>
  );
}

function ProductBlock({ pr }: { pr: ProductPlan }) {
  const invested = pr.positions.reduce((s, p) => s + (p.sizePct || 0), 0);
  return (
    <div className="card product">
      <div className="product-head">
        <div>
          <h3>{pr.product}</h3>
          <span className="muted product-alias">{PRODUCT_BACKEND[pr.product] ?? ""}</span>
        </div>
        <div className="product-stats">
          <span><b>{pr.reserveTargetPct}%</b> reserve</span>
          {pr.walDays != null && <span><b>{pr.walDays}d</b> WAL</span>}
          <span><b>{Math.round(invested)}%</b> invested</span>
        </div>
      </div>
      <p className="product-mandate">{pr.mandate}</p>

      {pr.positions.length > 0 ? (
        <div className="blotter-wrap">
          <table className="blotter">
            <thead>
              <tr>
                <th>Instrument</th>
                <th className="num">Tenor</th>
                <th className="num">Yield</th>
                <th className="num">Size</th>
                {pr.product === "Fixed Yield" && <th>ALM</th>}
                <th>Timing</th>
              </tr>
            </thead>
            <tbody>
              {pr.positions.map((p, i) => <PositionRow key={i} p={p} showAlm={pr.product === "Fixed Yield"} />)}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Hold cash — no research-backed positions this run.</p>
      )}

      <div className="product-foot">
        <div><span className="mini-label">Liquidity</span> {pr.liquidityCheck}</div>
        <div><span className="mini-label">Concentration</span> {pr.concentrationCheck}</div>
        <div><span className="mini-label">Risks</span> {pr.risks.join("; ")}</div>
      </div>
    </div>
  );
}

function PositionRow({ p, showAlm }: { p: Position; showAlm: boolean }) {
  return (
    <tr>
      <td>
        <div className="pos-inst">{p.instrument}</div>
        <div className="pos-sub">
          {p.country}
          {p.basedOn ? <> · <span title="grounded in research">{p.basedOn}</span></> : null}
          <div className="pos-why">{p.rationale}</div>
        </div>
      </td>
      <td className="num">{p.tenorDays}d</td>
      <td className="num">{p.indicativeYieldPct != null ? `${p.indicativeYieldPct}%` : "—"}</td>
      <td className="num"><b>{p.sizePct}%</b>{p.sizeNote ? <div className="pos-sub">{p.sizeNote}</div> : null}</td>
      {showAlm && <td>{p.almTier ?? "—"}</td>}
      <td>{p.timing}</td>
    </tr>
  );
}
