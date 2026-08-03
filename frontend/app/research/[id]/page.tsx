"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { api, type Finding } from "@/lib/api";
import { useApi } from "@/components/hooks";
import { Markdown, extractToc, stripLeadingH1 } from "@/components/Markdown";
import { ChartExhibits } from "@/components/Charts";
import { SignalPanel } from "@/components/Signal";
import { Figures } from "@/components/Figures";

const KIND_LABEL: Record<string, string> = {
  equity: "Equity deep-dive",
  fixed_income: "Fixed-income deep-dive",
  sector: "Sector report",
  deep_research: "Deep research",
};

export default function ReportReader() {
  const { id } = useParams<{ id: string }>();
  const { data: r, loading, error } = useApi(() => api.report(id), [id]);
  const [copied, setCopied] = useState(false);
  const [showSources, setShowSources] = useState(false);

  const body = useMemo(() => (r ? stripLeadingH1(r.bodyMarkdown) : ""), [r]);
  const toc = useMemo(() => extractToc(body), [body]);
  const active = useScrollSpy(toc.map((t) => t.id));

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
    <article className="reader">
      <Link href={back} className="muted reader-back">← {backLabel}</Link>

      <header className="reader-header">
        <span className="eyebrow">{KIND_LABEL[r.kind] ?? r.kind}</span>
        <h1>{r.title}</h1>
        <div className="report-meta">
          <span><b>Subject</b> {r.subject}</span>
          {r.region && <span><b>Region</b> {r.region}</span>}
          <span><b>Date</b> {new Date(r.createdAt).toLocaleDateString()}</span>
          <span><b>Cost</b> ${r.costUsd.toFixed(3)}</span>
          <span className="badge">{r.status}</span>
        </div>
        {r.teaser && <p className="lead">{r.teaser}</p>}
        <div className="copy-row">
          {r.tweet && <button className="btn small" onClick={copyTweet}>{copied ? "Copied ✓" : "Copy teaser tweet"}</button>}
          <a className="btn ghost small" href={api.reportExportUrl(r.id, "md")}>Download .md</a>
          <a className="btn ghost small" href={api.reportExportUrl(r.id, "docx")}>Download .docx</a>
        </div>
      </header>

      <div className="reader-body">
        <div className="reader-main">
          {r.sections?.images && r.sections.images.length > 0 && <Figures images={r.sections.images} />}
          {r.sections?.signal && <SignalPanel signal={r.sections.signal} />}
          {r.sections?.charts && r.sections.charts.length > 0 && <ChartExhibits charts={r.sections.charts} />}
          <Markdown>{body}</Markdown>

          {r.findings && r.findings.length > 0 && (
            <section id="sources">
              <div className="divider" />
              <button className="btn ghost small" onClick={() => setShowSources((s) => !s)} aria-expanded={showSources}>
                {showSources ? "Hide sources" : `Show sources (${r.findings.length})`}
              </button>
              {showSources && (
                <div style={{ marginTop: 12 }}>
                  <p className="muted" style={{ fontSize: 12, marginBottom: 10 }}>
                    The evidence this report is grounded in.
                  </p>
                  {r.findings.map((f) => <FindingRow key={f.id} f={f} />)}
                </div>
              )}
            </section>
          )}
        </div>

        {toc.length > 1 && (
          <aside className="toc" aria-label="On this page">
            <div className="toc-title">On this page</div>
            <nav>
              {toc.map((t) => (
                <a
                  key={t.id}
                  href={`#${t.id}`}
                  className={`${t.depth === 3 ? "d3" : ""} ${active === t.id ? "on" : ""}`.trim()}
                >
                  {t.text}
                </a>
              ))}
            </nav>
          </aside>
        )}
      </div>
    </article>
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

/** Highlights the TOC entry for the section currently in view. */
function useScrollSpy(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join("|");
  useEffect(() => {
    const targets = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (targets.length === 0) return;
    const seen = new Map<string, number>();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.intersectionRatio);
        let best: string | null = null;
        let bestRatio = 0;
        for (const [id, ratio] of seen) {
          if (ratio > bestRatio) { bestRatio = ratio; best = id; }
        }
        if (best) setActive(best);
      },
      { rootMargin: "-72px 0px -60% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    targets.forEach((t) => obs.observe(t));
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}
