"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, type ResearchReport } from "@/lib/api";
import { useApi, useMutation } from "@/components/hooks";
import { Running } from "@/components/Running";

export default function Research() {
  const router = useRouter();
  const desks = useApi(() => api.desks());
  const reports = useApi(() => api.reports());
  const { pending, error, run } = useMutation();

  const [fi, setFi] = useState(0); // index into fixedIncome
  const [equity, setEquity] = useState("Apple Inc.");

  const universe = desks.data;
  const coverage = (reports.data ?? []).filter((r) => r.kind === "equity" || r.kind === "fixed_income");

  async function runFi() {
    const region = universe?.fixedIncome[fi];
    if (!region) return;
    const r = await run("fi", () => api.runDeskDeepDive("fixed_income", region.subject, region.region));
    if (r) router.push(`/research/${r.id}`);
  }
  async function runEquity() {
    const pick = universe?.equity.find((e) => e.name === equity);
    const r = await run("equity", () => api.runDeskDeepDive("equity", equity, pick?.region));
    if (r) router.push(`/research/${r.id}`);
  }

  return (
    <div className="page-stack">
      <div className="page-head">
        <span className="eyebrow">Research desks</span>
        <h1>Two desks. Full reports.</h1>
        <p>
          The fixed-income desk runs per-region sovereign &amp; credit deep-dives; the equity desk runs per-name
          deep-dives. Each is a full, cited report from the deep-research engine — grounded in free public sources,
          ready to read or publish.
        </p>
      </div>

      {error && <div className="notice notice-error" role="alert"><div><strong>Run failed</strong><span>{error}</span></div></div>}

      <div className="grid cols-2">
        <div className="card">
          <h3>Fixed-income desk</h3>
          <label>Region</label>
          <select value={fi} onChange={(e) => setFi(Number(e.target.value))} disabled={!!pending}>
            {universe?.fixedIncome.map((r, i) => (
              <option key={r.region} value={i}>{r.name}</option>
            ))}
          </select>
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={!!pending || !universe} onClick={runFi}>
              {pending === "fi" ? "Running desk…" : "Run fixed-income deep-dive"}
            </button>
          </div>
          <small>Sovereign debt, macro, rates, FX &amp; credit — grounded in macro, filings, news and reference sources.</small>
        </div>

        <div className="card">
          <h3>Equity desk</h3>
          <label>Company</label>
          <input
            value={equity}
            onChange={(e) => setEquity(e.target.value)}
            placeholder="Apple Inc. / Geregu Power Plc"
            disabled={!!pending}
            list="equity-watchlist"
          />
          <datalist id="equity-watchlist">
            {universe?.equity.map((e) => <option key={e.name} value={e.name} />)}
          </datalist>
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={!!pending || !equity.trim()} onClick={runEquity}>
              {pending === "equity" ? "Analyzing…" : "Run equity deep-dive"}
            </button>
          </div>
          <small>Any listed name — the watchlist auto-suggests, or type your own. Fundamentals, filings and market context.</small>
        </div>
      </div>

      {pending && <Running label={pending === "fi" ? "Fixed-income deep-dive running" : "Equity deep-dive running"} />}

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Coverage reports</h2>
            <p>Every desk deep-dive, newest first.</p>
          </div>
          {coverage.length > 0 && <span className="muted" style={{ fontSize: 12 }}>{coverage.length} report{coverage.length === 1 ? "" : "s"}</span>}
        </div>
        <div className="service-list">
          {reports.loading && <p className="spinner" style={{ padding: 14 }}>Loading…</p>}
          {!reports.loading && coverage.length === 0 && <p className="muted" style={{ padding: 14 }}>No reports yet — run a desk above.</p>}
          {coverage.map((r) => <ReportRow key={r.id} r={r} />)}
        </div>
      </section>
    </div>
  );
}

function ReportRow({ r }: { r: ResearchReport }) {
  return (
    <Link href={`/research/${r.id}`} className="report-item">
      <h3>{r.title}</h3>
      <div className="report-meta">
        <span className="badge">{r.kind === "fixed_income" ? "fixed income" : r.kind}</span>
        {r.region && <span>· {r.region}</span>}
        <span>· {new Date(r.createdAt).toLocaleDateString()}</span>
        <span>· {r.status}</span>
      </div>
    </Link>
  );
}
