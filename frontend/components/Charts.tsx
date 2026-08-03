"use client";
import type { ChartSpec } from "@/lib/api";

/**
 * Self-contained SVG exhibits for a report — bar and line charts drawn from the
 * grounded series the engine extracted (no chart library, theme-aware via CSS vars).
 */
const W = 460;
const H = 200;
const PAD = { top: 14, right: 14, bottom: 34, left: 44 };

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

function fmt(v: number): string {
  return Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(2);
}

function Chart({ spec }: { spec: ChartSpec }) {
  const vals = spec.series.map((p) => p.value);
  const lo = Math.min(0, ...vals);
  const hi = niceMax(Math.max(...vals, 0.0001));
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (spec.series.length === 1 ? iw / 2 : (i / (spec.series.length - 1)) * iw);
  const y = (v: number) => PAD.top + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * (hi - lo));

  return (
    <figure className="chart">
      <figcaption className="chart-title">{spec.title}{spec.unit ? ` (${spec.unit})` : ""}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={spec.title} preserveAspectRatio="xMidYMid meet">
        {ticks.map((t, i) => (
          <g key={i}>
            <line className="chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="chart-axis" x={PAD.left - 6} y={y(t) + 3} textAnchor="end">{fmt(t)}</text>
          </g>
        ))}
        {spec.type === "bar"
          ? spec.series.map((p, i) => {
              const bw = Math.max(6, (iw / spec.series.length) * 0.62);
              const bx = x(i) - bw / 2;
              return <rect key={i} className="chart-bar" x={bx} y={y(p.value)} width={bw} height={Math.max(0, y(lo) - y(p.value))} rx={1} />;
            })
          : (
            <>
              <polyline
                className="chart-line"
                fill="none"
                points={spec.series.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")}
              />
              {spec.series.map((p, i) => <circle key={i} className="chart-dot" cx={x(i)} cy={y(p.value)} r={2.5} />)}
            </>
          )}
        {spec.series.map((p, i) => (
          <text key={i} className="chart-axis" x={x(i)} y={H - PAD.bottom + 14} textAnchor="middle">
            {p.label.length > 8 ? p.label.slice(0, 8) : p.label}
          </text>
        ))}
      </svg>
      {spec.source && <div className="chart-source">Source: {spec.source}</div>}
    </figure>
  );
}

export function ChartExhibits({ charts }: { charts: ChartSpec[] }) {
  if (!charts?.length) return null;
  return (
    <section className="exhibits" aria-label="Exhibits">
      <div className="exhibits-head">Exhibits</div>
      <div className="exhibits-grid">
        {charts.map((c, i) => <Chart key={i} spec={c} />)}
      </div>
    </section>
  );
}
