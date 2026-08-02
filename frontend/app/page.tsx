"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useApi } from "@/components/hooks";

export default function Dashboard() {
  const { data, loading, error, reload } = useApi(() => api.overview());
  const pillars = [
    { label: "Research desks", desc: "Fixed-income (per region) and equity (per name) deep-dives — full cited reports.", href: "/research", key: "reports", index: "01" },
    { label: "Deep research", desc: "Any company, industry, or topic → a full, cited report with a postable teaser.", href: "/deep-research", key: "reports", index: "02" },
    { label: "Portfolio", desc: "Playbook-compliant allocation plans across Piron's pools, as its portfolio manager.", href: "/portfolio", key: "plans", index: "03" },
    { label: "Fundraising", desc: "Funder research, tailored applications, and bespoke investor decks.", href: "/fundraising", key: "opportunities", index: "04" },
  ];

  return (
    <div className="page-stack">
      <div className="page-head">
        <span className="eyebrow">Operating overview</span>
        <h1>Capital intelligence, in one place.</h1>
        <p>Research, portfolio decisions, and fundraising execution for Piron Finance.</p>
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          <div>
            <strong>Live data is temporarily unavailable</strong>
            <span>Figures could not be refreshed. Your saved work is unaffected.</span>
          </div>
          <button className="btn ghost small" onClick={reload}>Retry</button>
        </div>
      )}

      <section className="section" aria-labelledby="activity-title">
        <div className="section-head">
          <div>
            <h2 id="activity-title">Firm activity</h2>
            <p>Current coverage and work product across the platform.</p>
          </div>
          <span className="as-of">Live</span>
        </div>
        <div className="metric-grid">
          <Stat label="Reports" value={loading ? "…" : data?.counts?.reports} />
          <Stat label="Allocation plans" value={loading ? "…" : data?.counts?.plans} />
          <Stat label="Opportunities" value={loading ? "…" : data?.counts?.opportunities} />
          <Stat label="Markets" value={loading ? "…" : data?.markets} />
        </div>
      </section>

      <section className="section" aria-labelledby="pillars-title">
        <div className="section-head">
          <div>
            <h2 id="pillars-title">The desks</h2>
            <p>Four operating pillars — from market signal to an actionable output.</p>
          </div>
        </div>
        <div className="service-list">
          {pillars.map((p) => (
            <Link key={p.href} href={p.href} className="service-row">
              <span className="service-index">{p.index}</span>
              <span className="service-copy">
                <strong>{p.label}</strong>
                <span>{p.desc}</span>
              </span>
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
