"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useApi } from "@/components/hooks";

export default function Dashboard() {
  const { data, loading, error, reload } = useApi(() => api.overview());
  const desks = [
    { label: "Fixed-income research", desc: "Market desks across LatAm, Africa, MENA, Asia, and EM Europe.", href: "/research", key: "notes", index: "01" },
    { label: "Treasury advisory", desc: "Reserve strategy and allocation guidance for Piron Finance.", href: "/advisory", key: "advisory", index: "02" },
    { label: "Fundraising", desc: "Funder discovery, tailored applications, and investor materials.", href: "/fundraising", key: "opportunities", index: "03" },
  ];

  return (
    <div className="page-stack">
      <div className="page-head">
        <span className="eyebrow">Operating overview</span>
        <h1>Capital intelligence, in one place.</h1>
        <p>Research, treasury decisions, and fundraising execution for Piron Finance.</p>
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
          <Stat label="Markets" value={loading ? "…" : data?.markets} />
          <Stat label="Research notes" value={loading ? "…" : data?.counts?.notes} />
          <Stat label="Recommendations" value={loading ? "…" : data?.counts?.recommendations} />
          <Stat label="Opportunities" value={loading ? "…" : data?.counts?.opportunities} />
        </div>
      </section>

      <section className="section" aria-labelledby="desks-title">
        <div className="section-head">
          <div>
            <h2 id="desks-title">Operating desks</h2>
            <p>Move from market signal to an actionable internal output.</p>
          </div>
        </div>
        <div className="service-list">
          {desks.map((desk) => (
            <Link key={desk.href} href={desk.href} className="service-row">
              <span className="service-index">{desk.index}</span>
              <span className="service-copy">
                <strong>{desk.label}</strong>
                <span>{desk.desc}</span>
              </span>
              <span className="service-count">{loading ? "…" : data?.counts?.[desk.key] ?? 0}</span>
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
