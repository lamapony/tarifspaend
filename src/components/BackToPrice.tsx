"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { setCarried, useCarried } from "@/lib/carried";

type Named = { slug: string; name: string };

/**
 * The closing link back to the home page on the ranking and the method page. The home page's "Sammenlign med de andre"
 * (once a company is chosen; the preset opens the plain ranking) and the company page's "Se ranglisten" open the ranking
 * on the company's row (`/netselskaber#<slug>`); "Sådan regner vi" and the header's "Metode" open
 * `/metode?selskab=<slug>` (a query, because the method page's own contents links use the hash). A plain "/" then
 * opened the preset company under the words "hos dit netselskab". With a company in the address, or carried from the home
 * page in this tab, the link names it and carries it (`/#selskab=<slug>`); without one (or without JavaScript) it stays
 * the plain link. Nothing stored.
 */
export function BackToPrice({ companies, className }: { companies: Named[]; className?: string }) {
  const carried = useCarried();
  const [named, setNamed] = useState<Named | null>(null);
  useEffect(() => {
    const read = () => {
      // The ranking's row hash first, then the query (an in-page link like #krydstjek leaves it). Slugs are ASCII.
      const find = (slug?: string | null) => companies.find((x) => x.slug === slug?.toLowerCase());
      const c = find(window.location.hash.slice(1)) ?? find(new URLSearchParams(window.location.search).get("selskab")) ?? null;
      setNamed(c);
      // The header on this page then carries it too (a season chosen on the home page stays with its company).
      if (c) setCarried((prev) => (prev?.slug === c.slug ? prev : { slug: c.slug, hash: `#selskab=${c.slug}` }));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [companies]);
  const company = named ?? companies.find((x) => x.slug === carried?.slug) ?? null;
  return (
    <Link href={company ? `/#selskab=${company.slug}` : "/"} prefetch={false} className={className} data-testid="back-to-price">
      {/* One text box: the link is an inline-flex tap target, where loose text and spans would become separate items. */}
      <span>
        Se hele prisen time for time hos{" "}
        {company
          ? // A phone never breaks a name at its hyphen ("TREFOR El-/net A/S"); spaces still break.
            company.name.split(" ").map((w, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                {w.includes("-") ? <span className="whitespace-nowrap">{w}</span> : w}
              </Fragment>
            ))
          : "dit netselskab"}
      </span>
    </Link>
  );
}
