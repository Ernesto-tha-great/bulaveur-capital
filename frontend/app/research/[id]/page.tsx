"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api, type Finding } from "@/lib/api";
import { useApi } from "@/components/hooks";
import { Markdown } from "@/components/Markdown";

export default function ReportReader() {
  const { id } = useParams<{ id: string }>();
  const { data: r, loading, error } = useApi(() => api.report(id), [id]);
  const [copied, setCopied] = useState(false);

  if (loading) return <p className="spinner">Loading report…</p>;
  if (error) return <p className="err">{error}</p>;
  if (!r) return <p className="muted">Report not found.</p>;

  const back = r.kind === "deep_research" ? "/deep-research" : "/research";
  const backLabel = r.kind === "deep_research" ? "Deep research" : "Research";

  async function copyTweet() {
    if (!r?.tweet) return;
    await navigator.clipboard.writeText(r.tweet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div>
      <div className="page-head">
        <Link href={back} className="muted">← {backLabel}</Link>
        <h1 style={{ marginTop: 8 }}>{r.title}</h1>
        <div className="report-meta">
          <span><b>Subject</b> {r.subject}</span>
          {r.region && <span><b>Region</b> {r.region}</span>}
          <span><b>Profile</b> {r.profile.replace("_", " ")}</span>
          <span><b>Date</b> {new Date(r.createdAt).toLocaleDateString()}</span>
          <span><b>Cost</b> ${r.costUsd.toFixed(3)}</span>
          <span className="badge">{r.status}</span>
        </div>
      </div>

      {r.teaser && <p className="teaser">{r.teaser}</p>}

      <div className="copy-row">
        {r.tweet && <button className="btn small" onClick={copyTweet}>{copied ? "Copied ✓" : "Copy teaser tweet"}</button>}
        <a className="btn ghost small" href={api.reportExportUrl(r.id, "md")}>Download .md</a>
        <a className="btn ghost small" href={api.reportExportUrl(r.id, "docx")}>Download .docx</a>
      </div>

      <Markdown>{r.bodyMarkdown}</Markdown>

      {r.findings && r.findings.length > 0 && (
        <>
          <div className="divider" />
          <h2>Research trail</h2>
          <p className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
            {r.findings.length} evidence points the report is grounded in.
          </p>
          <div>
            {r.findings.map((f) => <FindingRow key={f.id} f={f} />)}
          </div>
        </>
      )}
    </div>
  );
}

function FindingRow({ f }: { f: Finding }) {
  return (
    <div className="finding">
      <span className="claim">
        {f.claim}
        {f.value ? <> — <span className="val">{f.value}</span></> : null}
      </span>
      <span className="src">
        {f.sourceClass ? `[${f.sourceClass}] ` : ""}
        <a href={f.sourceUrl} target="_blank" rel="noreferrer noopener">{f.sourceTitle || f.sourceUrl}</a>
      </span>
    </div>
  );
}
