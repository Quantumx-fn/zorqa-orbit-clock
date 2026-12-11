"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV = [
  { href: "/", label: "Globe" },
  { href: "/clock/", label: "Quantum Clock" },
  { href: "/timeline/", label: "Timeline" },
  { href: "/launches/", label: "Launch Watch" },
  { href: "/ground/", label: "Ground Live" },
  { href: "/method/", label: "Method" },
  { href: "/press/", label: "Press" },
];

/** A small dial with one hand, the same instrument as the home page. */
export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="var(--brass)" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="4.2" fill="var(--chalk)" />
      <line x1="12" y1="12" x2="19.4" y2="6.5" stroke="var(--brass)" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function SiteHeader() {
  const path = usePathname() || "/";
  const norm = (p: string) => (p.endsWith("/") ? p : p + "/");
  return (
    <header className="site-head">
      <Link href="/" className="brand">
        <BrandMark />
        Orbit Clock <small>by Zorqa</small>
      </Link>
      <nav className="nav" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} aria-current={norm(path) === n.href ? "page" : undefined}>
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
