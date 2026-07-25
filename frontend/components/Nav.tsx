"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { group: "Overview", items: [{ href: "/", label: "Dashboard" }] },
  {
    group: "Research",
    items: [
      { href: "/research", label: "Fixed Income" },
      { href: "/advisory", label: "Treasury Advisory" },
    ],
  },
  {
    group: "Capital",
    items: [
      { href: "/fundraising", label: "Fundraising" },
    ],
  },
];

export function Nav() {
  const path = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">
        Bulaveur<span>.</span>
      </div>
      <nav className="nav">
        {LINKS.map((section) => (
          <div key={section.group}>
            <div className="group">{section.group}</div>
            {section.items.map((l) => {
              const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
              return (
                <Link key={l.href} href={l.href} className={active ? "active" : ""}>
                  {l.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </aside>
  );
}
