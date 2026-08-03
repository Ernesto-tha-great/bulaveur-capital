"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useApi } from "@/components/hooks";

export default function Dashboard() {
  const { data, loading, error, reload } = useApi(() => api.overview());
  const reports = useApi(() => api.reports());
  const plans = useApi(() => api.plans());
  const scout = useApi(() => api.scoutSignals());

  const pillars = [
    { label: "Research desks", desc: "Fixed-income and equity deep-dives — full cited reports.", href: "/research", key: "reports", index: "01" },
    { label: "Deep research", desc: "Any company, industry, or topic → a full cited report.", href: "/deep-research", key: "reports", index: "02" },
    { label: "Portfolio", desc: "Playbook-compliant instrument-level allocation across Piron's pools.", href: "/portfolio", key: "plans", index: "03" },
    { label: "Fundraising", desc: "Funder research, tailored applications, and investor decks.", href: "/fundraising", key: "opportunities", index: "04" },
  ];
  const latestReports = reports.data?.slice(0, 6) ?? [];
  const book = plans.data?.[0];
  const radar = (scout.data ?? []).slice(0, 5);

  return (
    <div className="page-stack">
      <div className="page-head">
        <span className="eyebrow">Operating overview</span>
        <h1>The desk, live.</h1>
        <p>Autonomous research, portfolio decisions, and fundraising for Piron Finance — everything the fund is doing, in one place.</p>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          <div><strong>Live data is temporarily unavailable</strong><span>Figures could not be refreshed. Your saved work is unaffected.</span></div>
          <button className="btn ghost small" onClick={reload}>Retry</button>
        </div>
      )}

      <section className="section" aria-labelledby="activity-title">
        <div className="section-head">
          <div><h2 id="activity-title">Firm activity</h2><p>Current coverage and work product.</p></div>
          <span className="as-of">Live</span>
        </div>
        <div className="metric-grid">
          <Stat label="Reports" value={loading ? "…" : data?.counts?.reports} />
          <Stat label="Allocation plans" value={loading ? "…" : data?.counts?.plans} />
          <Stat label="Opportunities" value={loading ? "…" : data?.counts?.opportunities} />
          <Stat label="Markets" value={loading ? "…" : data?.markets} />
        </div>
      </section>

      <div className="grid cols-2" style={{ gap: 24, alignItems: "start" }}>
        <section className="section">
          <div className="section-head"><div><h2>Latest research</h2><p>Freshest desk output.</p></div><Link href="/research" className="muted" style={{ fontSize: 12 }}>All →</Link></div>
          <div className="service-list">
            {reports.loading && <p className="spinner" style={{ padding: 14 }}>Loading…</p>}
            {!reports.loading && latestReports.length === 0 && <p className="muted" style={{ padding: 14 }}>No reports yet.</p>}
            {latestReports.map((r) => (
              <Link key={r.id} href={`/research/${r.id}`} className="report-item">
                <h3>{r.title}</h3>
                <div className="report-meta">
                  <span className="badge">{r.kind === "fixed_income" ? "fixed income" : r.kind.replace("_", " ")}</span>
                  {r.region && <span>· {r.region}</span>}
                  <span>· {new Date(r.createdAt).toLocaleDateString()}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="section-head"><div><h2>Scout radar</h2><p>What Bulaveur is watching.</p></div><Link href="/research" className="muted" style={{ fontSize: 12 }}>Radar →</Link></div>
          <div className="service-list">
            {scout.loading && <p className="spinner" style={{ padding: 14 }}>Loading…</p>}
            {!scout.loading && radar.length === 0 && <p className="muted" style={{ padding: 14 }}>Radar is empty.</p>}
            {radar.map((s) => {
              const inner = (
                <>
                  <span className="service-index">{s.score}</span>
                  <span className="service-copy"><strong>{s.headline}</strong><span>{s.subject}{s.region ? ` · ${s.region}` : ""}</span></span>
                  <span className="service-count"><span className={`badge ${s.status === "reported" ? "green" : s.status === "selected" ? "blue" : ""}`}>{s.status}</span></span>
                  <span className="service-arrow" aria-hidden="true">{s.reportId ? "→" : ""}</span>
                </>
              );
              return s.reportId
                ? <Link key={s.id} href={`/research/${s.reportId}`} className="service-row">{inner}</Link>
                : <div key={s.id} className="service-row">{inner}</div>;
            })}
          </div>
        </section>
      </div>

      {book?.pools?.thesis && (
        <section className="section">
          <div className="section-head"><div><h2>Current book</h2><p>The portfolio manager&apos;s latest view.</p></div><Link href="/portfolio" className="muted" style={{ fontSize: 12 }}>Portfolio →</Link></div>
          <Link href="/portfolio" className="card" style={{ display: "block" }}>
            <div className="thesis"><div className="stat-label">Thesis</div><p>{book.pools.thesis}</p></div>
          </Link>
        </section>
      )}

      <section className="section" aria-labelledby="pillars-title">
        <div className="section-head"><div><h2 id="pillars-title">The desks</h2><p>Four operating pillars.</p></div></div>
        <div className="service-list">
          {pillars.map((p) => (
            <Link key={p.href} href={p.href} className="service-row">
              <span className="service-index">{p.index}</span>
              <span className="service-copy"><strong>{p.label}</strong><span>{p.desc}</span></span>
              <span className="service-count">{loading ? "…" : data?.counts?.[p.key] ?? 0}</span>
              <span className="service-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value?: number | string }) {
  return (
    <div className="metric">
      <span className="metric-value">{value ?? "—"}</span>
      <span className="metric-label">{label}</span>
    </div>
  );
}
