"use client";
import Link from "next/link";
import { api } from "@/lib/api";
import { useApi } from "@/components/hooks";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export default function Dashboard() {
  const { data, loading, error } = useApi(() => api.overview());
  const cards = [
    { label: "Fixed-Income Research", desc: "Per-market EM desks — LatAm, Africa, MENA, Asia, EM Europe.", href: "/research", key: "notes" },
    { label: "Treasury Advisory", desc: "Reserves & allocation guidance for Piron.", href: "/advisory", key: "advisory" },
    { label: "Fundraising", desc: "Scout funders, tailor applications, design decks.", href: "/fundraising", key: "opportunities" },
  ];
  return (
    <div>
      <div className="page-head">
        <h1>Bulaveur Capital</h1>
        <p>The AI hedge fund for Piron Finance — fixed-income research, treasury advisory, and fundraising, in one console.</p>
      </div>
      {error && (
        <p className="err">
          API unreachable ({error}). Start the backend, then set <span className="mono">NEXT_PUBLIC_API_URL</span> (currently {API_URL}).
        </p>
      )}
      <div className="grid cols-4">
        <Stat label="Markets" value={data?.markets} />
        <Stat label="Research notes" value={data?.counts?.notes} />
        <Stat label="Recommendations" value={data?.counts?.recommendations} />
        <Stat label="Opportunities" value={data?.counts?.opportunities} />
      </div>
      <div className="divider" />
      <div className="grid cols-3">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card" style={{ display: "block" }}>
            <h3>{c.label}</h3>
            <p className="muted">{c.desc}</p>
            <span className="badge blue">{loading ? "…" : data?.counts?.[c.key] ?? 0} items</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <div className="card">
      <div className="stat">{value ?? "—"}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
