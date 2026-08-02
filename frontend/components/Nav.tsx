"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/research", label: "Research" },
  { href: "/deep-research", label: "Deep research" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/fundraising", label: "Fundraising" },
];

export function Nav() {
  const path = usePathname();
  return (
    <header className="site-header">
      <div className="masthead">
        <Link href="/" className="brand" aria-label="Bulaveur Capital overview">
          Bulaveur<span>.</span>
        </Link>
        <span className="brand-note">capital operating console</span>
        <span className="environment"><i aria-hidden="true" /> Internal</span>
      </div>
      <nav className="nav" aria-label="Primary navigation">
        {LINKS.map((link) => {
          const active = link.href === "/" ? path === "/" : path.startsWith(link.href);
          return (
            <Link key={link.href} href={link.href} className={active ? "active" : ""}>
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
