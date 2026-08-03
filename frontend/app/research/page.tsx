"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, type ResearchReport, type ScoutSignal } from "@/lib/api";
import { useApi, useMutation } from "@/components/hooks";
import { Running } from "@/components/Running";

export default function Research() {
  const router = useRouter();
  const desks = useApi(() => api.desks());
  const reports = useApi(() => api.reports());
  const sweep = useApi(() => api.sweepStatus());

  // Independent run state per desk — running one never blocks the other.
  const scout = useApi(() => api.scoutSignals());
  const scoutStat = useApi(() => api.scoutStatus());
  const fi = useMutation();
  const eq = useMutation();
  const rg = useMutation();
  const sw = useMutation();
  const sc = useMutation();

  const [fiIdx, setFiIdx] = useState(0);
  const [equity, setEquity] = useState("Apple Inc.");
  const [regionIdx, setRegionIdx] = useState(0);

  const running = sweep.data?.running;
  const isSweeping = !!(running?.equity || running?.fixed_income);

  // While a sweep is running, poll status + refresh reports.
  useEffect(() => {
    if (!isSweeping) return;
    const t = setInterval(() => { sweep.reload(); reports.reload(); }, 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSweeping]);

  const scoutRunning = scoutStat.data?.running;
  useEffect(() => {
    if (!scoutRunning) return;
    const t = setInterval(() => { scoutStat.reload(); scout.reload(); reports.reload(); }, 20000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoutRunning]);

  async function runScout() {
    await sc.run("scout", () => api.runScout(3));
    scoutStat.reload();
  }

  const universe = desks.data;
  const coverage = (reports.data ?? []).filter((r) => r.kind === "equity" || r.kind === "fixed_income");

  async function runFi() {
    const region = universe?.fixedIncome[fiIdx];
    if (!region) return;
    const r = await fi.run("fi", () => api.runDeskDeepDive("fixed_income", region.subject, region.region));
    if (r) router.push(`/research/${r.id}`);
  }
  async function runEquity() {
    const pick = universe?.equity.find((e) => e.name === equity);
    const r = await eq.run("eq", () => api.runDeskDeepDive("equity", equity, pick?.region));
    if (r) router.push(`/research/${r.id}`);
  }
  async function runRegion() {
    const reg = universe?.regions?.[regionIdx];
    if (!reg) return;
    const r = await rg.run("rg", () => api.runRegionalAlpha(reg.name));
    if (r) router.push(`/research/${r.id}`);
  }
  async function fullSweep(kind: "equity" | "fixed_income" | "regional_fi" | "both") {
    await sw.run("sweep", () => api.sweepDesks(kind));
    sweep.reload();
  }

  const fiCount = universe?.fixedIncome.length ?? 0;
  const eqCount = universe?.equity.length ?? 0;

  return (
    <div className="page-stack">
      <div className="page-head">
        <span className="eyebrow">Research desks</span>
        <h1>Coverage runs itself.</h1>
        <p>
          Two independent desks sweep the whole universe on their own — fixed income twice a day, equities daily —
          turning free public sources into full, cited reports. Trigger a sweep or a single name by hand when you want;
          you don&apos;t have to babysit it.
        </p>
      </div>

      {/* Scout radar — self-directed coverage */}
      <section className="section" aria-labelledby="radar-title">
        <div className="section-head">
          <div>
            <h2 id="radar-title">Scout radar</h2>
            <p>What Bulaveur is detecting across the sources and choosing to research on its own (auto: 06:00 &amp; 18:00 UTC).</p>
          </div>
          <button className="btn ghost small" disabled={!!sc.pending || scoutRunning} onClick={runScout}>
            {scoutRunning || sc.pending ? "Scouting…" : "Run scout"}
          </button>
        </div>
        {sc.error && <p className="err" style={{ marginBottom: 8 }}>{sc.error}</p>}
        <div className="service-list">
          {scout.loading && <p className="spinner" style={{ padding: 14 }}>Loading…</p>}
          {!scout.loading && (scout.data?.length ?? 0) === 0 && (
            <p className="muted" style={{ padding: 14 }}>Radar is empty — run the scout to detect what&apos;s moving.</p>
          )}
          {scout.data?.slice(0, 12).map((s) => <RadarRow key={s.id} s={s} />)}
        </div>
      </section>

      {/* Autonomous coverage control */}
      <section className="section">
        <div className="coverage">
          <div className="coverage-row">
            <div>
              <div className="stat-label">Fixed-income desk</div>
              <div className="coverage-n">{fiCount} <span>regions</span></div>
              <div className="muted coverage-cadence">Auto: 05:00 &amp; 17:00 UTC daily{running?.fixed_income ? " · running now" : ""}</div>
            </div>
            <button className="btn ghost small" disabled={!!sw.pending || running?.fixed_income} onClick={() => fullSweep("fixed_income")}>
              {running?.fixed_income ? "Sweeping…" : "Sweep FI now"}
            </button>
          </div>
          <div className="coverage-row">
            <div>
              <div className="stat-label">Equity desk</div>
              <div className="coverage-n">{eqCount} <span>names</span></div>
              <div className="muted coverage-cadence">Auto: 06:00 UTC daily{running?.equity ? " · running now" : ""}</div>
            </div>
            <button className="btn ghost small" disabled={!!sw.pending || running?.equity} onClick={() => fullSweep("equity")}>
              {running?.equity ? "Sweeping…" : "Sweep equities now"}
            </button>
          </div>
          <div className="coverage-row">
            <div>
              <div className="stat-label">Regional alpha</div>
              <div className="coverage-n">{universe?.regions?.length ?? 0} <span>regions</span></div>
              <div className="muted coverage-cadence">Auto: 04:30 UTC daily{running?.regional_fi ? " · running now" : ""} · &ldquo;what to buy&rdquo; per region</div>
            </div>
            <button className="btn ghost small" disabled={!!sw.pending || running?.regional_fi} onClick={() => fullSweep("regional_fi")}>
              {running?.regional_fi ? "Sweeping…" : "Sweep regions now"}
            </button>
          </div>
          <div className="coverage-row">
            <div>
              <div className="stat-label">Full universe</div>
              <div className="muted coverage-cadence">Kick off both country desks across every market at once.</div>
            </div>
            <button className="btn" disabled={!!sw.pending || isSweeping} onClick={() => fullSweep("both")}>
              {isSweeping ? "Sweep running…" : "Run full sweep"}
            </button>
          </div>
        </div>
        {isSweeping && <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Reports land as each name finishes — this list refreshes automatically.</p>}
        {sw.error && <p className="err" style={{ marginTop: 8 }}>{sw.error}</p>}
      </section>

      {/* Targeted single deep-dives — independent */}
      <div className="grid cols-2">
        <div className="card">
          <h3>Run a region</h3>
          <label>Fixed-income deep-dive</label>
          <select value={fiIdx} onChange={(e) => setFiIdx(Number(e.target.value))} disabled={!!fi.pending}>
            {universe?.fixedIncome.map((r, i) => <option key={r.region} value={i}>{r.name} · {r.bloc}</option>)}
          </select>
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={!!fi.pending || !universe} onClick={runFi}>
              {fi.pending ? "Running…" : "Run this region"}
            </button>
          </div>
          {fi.pending && <div style={{ marginTop: 10 }}><Running label="Fixed-income deep-dive running" /></div>}
          {fi.error && <p className="err" style={{ marginTop: 8 }}>{fi.error}</p>}
        </div>

        <div className="card">
          <h3>Run a name</h3>
          <label>Equity deep-dive</label>
          <input value={equity} onChange={(e) => setEquity(e.target.value)} placeholder="Apple Inc. / Geregu Power Plc" disabled={!!eq.pending} list="equity-watchlist" />
          <datalist id="equity-watchlist">
            {universe?.equity.map((e) => <option key={e.name} value={e.name} />)}
          </datalist>
          <div style={{ marginTop: 12 }}>
            <button className="btn" disabled={!!eq.pending || !equity.trim()} onClick={runEquity}>
              {eq.pending ? "Analyzing…" : "Run this name"}
            </button>
          </div>
          {eq.pending && <div style={{ marginTop: 10 }}><Running label="Equity deep-dive running" /></div>}
          {eq.error && <p className="err" style={{ marginTop: 8 }}>{eq.error}</p>}
        </div>
      </div>

      <div className="card">
        <h3>Find the alpha in a region</h3>
        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
          One report sweeps every country &amp; instrument in the region and ranks the best trades — &ldquo;what do I buy in Asia?&rdquo;
        </p>
        <label>Region</label>
        <select value={regionIdx} onChange={(e) => setRegionIdx(Number(e.target.value))} disabled={!!rg.pending} style={{ maxWidth: 420 }}>
          {universe?.regions?.map((r, i) => <option key={r.name} value={i}>{r.name} — {r.countries.length} countries</option>)}
        </select>
        <div style={{ marginTop: 12 }}>
          <button className="btn" disabled={!!rg.pending || !universe?.regions?.length} onClick={runRegion}>
            {rg.pending ? "Ranking the region…" : "Run regional alpha"}
          </button>
        </div>
        {rg.pending && <div style={{ marginTop: 10 }}><Running label="Regional alpha running" note="Sweeping every country in the region and ranking the trades. Multi-country — this can take a few minutes." /></div>}
        {rg.error && <p className="err" style={{ marginTop: 8 }}>{rg.error}</p>}
      </div>

      <section className="section">
        <div className="section-head">
          <div><h2>Coverage reports</h2><p>Every desk deep-dive, newest first.</p></div>
          {coverage.length > 0 && <span className="muted" style={{ fontSize: 12 }}>{coverage.length} report{coverage.length === 1 ? "" : "s"}</span>}
        </div>
        <div className="service-list">
          {reports.loading && <p className="spinner" style={{ padding: 14 }}>Loading…</p>}
          {!reports.loading && coverage.length === 0 && <p className="muted" style={{ padding: 14 }}>No reports yet — run a sweep above.</p>}
          {coverage.map((r) => <ReportRow key={r.id} r={r} />)}
        </div>
      </section>
    </div>
  );
}

const STATUS_CLASS: Record<string, string> = { reported: "green", selected: "blue", watch: "", skipped: "warn" };
function RadarRow({ s }: { s: ScoutSignal }) {
  const inner = (
    <>
      <span className="service-index">{s.score}</span>
      <span className="service-copy">
        <strong>{s.headline}</strong>
        <span>{s.subject}{s.region ? ` · ${s.region}` : ""} · {s.profile.replace("_", " ")}</span>
      </span>
      <span className="service-count"><span className={`badge ${STATUS_CLASS[s.status] ?? ""}`}>{s.status}</span></span>
      <span className="service-arrow" aria-hidden="true">{s.reportId ? "→" : ""}</span>
    </>
  );
  return s.reportId ? (
    <Link href={`/research/${s.reportId}`} className="service-row">{inner}</Link>
  ) : (
    <div className="service-row">{inner}</div>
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
