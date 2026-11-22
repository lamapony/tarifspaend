"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Named = { slug: string; name: string };

/**
 * The leaderboard's closing link back to the home page. The home page's "Sammenlign med de andre" and the company page's
 * "Se ranglisten" open the ranking on the company's row (`/netselskaber#<slug>`); a plain "/" then opened the preset
 * company under the words "hos dit netselskab". With a company in the hash the link names it and carries it
 * (`/#selskab=<slug>`); without one (or without JavaScript) it stays the plain link. Nothing stored.
 */
export function BackToPrice({ companies, className }: { companies: Named[]; className?: string }) {
  const [company, setCompany] = useState<Named | null>(null);
  useEffect(() => {
    const read = () => {
      const slug = window.location.hash.slice(1).toLowerCase(); // slugs are ASCII: nothing to decode
      setCompany(companies.find((c) => c.slug === slug) ?? null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [companies]);
  return (
    <Link href={company ? `/#selskab=${company.slug}` : "/"} prefetch={false} className={className} data-testid="back-to-price">
      Se hele prisen time for time hos {company ? company.name : "dit netselskab"}
    </Link>
  );
}
