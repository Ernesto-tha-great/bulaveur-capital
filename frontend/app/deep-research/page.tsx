"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, REPORT_PROFILES, type ReportProfile, type ResearchReport } from "@/lib/api";
import { useApi, useMutation } from "@/components/hooks";
import { Running } from "@/components/Running";

const PROFILE_LABEL: Record<ReportProfile, string> = {
  deep_research: "General (any topic)",
  equity: "Company / equity",
  fixed_income: "Sovereign / credit",
  sector: "Industry / sector",
};

export default function DeepResearch() {
  const router = useRouter();
  const reports = useApi(() => api.reports("deep_research"));
  const { pending, error, run } = useMutation();
  const [subject, setSubject] = useState("");
  const [profile, setProfile] = useState<ReportProfile>("deep_research");

  async function go() {
    if (!subject.trim()) return;
    const res = await run("deep", () => api.runDeep(subject.trim(), profile));
    if (res) router.push(`/research/${res.report.id}`);
  }

  return (
    <div className="page-stack">
      <div className="page-head">
        <span className="eyebrow">Deep research</span>
        <h1>Research anything, end to end.</h1>
        <p>
          Name a company, industry, or topic. Bulaveur plans the investigation, works parallel objectives across free
          public sources, reads the primary material, and writes a full, cited report — with a teaser you can post.
        </p>
      </div>

      {error && <div className="notice notice-error" role="alert"><div><strong>Research failed</strong><span>{error}</span></div></div>}

      <div className="card">
        <label>Subject</label>
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !pending && go()}
          placeholder="e.g. Geregu Power Plc · Nigerian power sector · stablecoin yield market"
          disabled={!!pending}
          autoFocus
        />
        <label>Lens</label>
        <select value={profile} onChange={(e) => setProfile(e.target.value as ReportProfile)} disabled={!!pending} style={{ maxWidth: 320 }}>
          {REPORT_PROFILES.map((p) => <option key={p} value={p}>{PROFILE_LABEL[p]}</option>)}
        </select>
        <div style={{ marginTop: 12 }}>
          <button className="btn" disabled={!!pending || !subject.trim()} onClick={go}>
            {pending ? "Researching…" : "Run deep research"}
          </button>
        </div>
      </div>

      {pending && <Running label="Deep research running" />}

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Report library</h2>
            <p>Free-form deep-research reports, newest first.</p>
          </div>
          {(reports.data?.length ?? 0) > 0 && (
            <span className="muted" style={{ fontSize: 12 }}>{reports.data!.length} report{reports.data!.length === 1 ? "" : "s"}</span>
          )}
        </div>
        <div className="service-list">
          {reports.loading && <p className="spinner" style={{ padding: 14 }}>Loading…</p>}
          {!reports.loading && (reports.data?.length ?? 0) === 0 && (
            <p className="muted" style={{ padding: 14 }}>No reports yet — run one above.</p>
          )}
          {reports.data?.map((r) => <ReportRow key={r.id} r={r} />)}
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
        <span>{r.subject}</span>
        <span>· {new Date(r.createdAt).toLocaleDateString()}</span>
        <span>· {r.status}</span>
      </div>
    </Link>
  );
}
