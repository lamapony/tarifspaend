"use client";

import Link from "next/link";
import { useEffect } from "react";
import { carryPage, useCarried } from "@/lib/carried";

type Target = "home" | "netselskaber" | "metode";
const PLAIN: Record<Target, string> = { home: "/", netselskaber: "/netselskaber", metode: "/metode" };

/**
 * A site link that keeps the company chosen on the home page (src/lib/carried.ts): the ranking opens on its row, the
 * method page names it in its way back, and home opens on it again. Without a chosen company it is the plain link.
 */
export function CarryLink({
  to,
  className,
  children,
  ...rest
}: { to: Target; className?: string; children: React.ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const carried = useCarried();
  if (carried && to === "netselskaber")
    // A full page load, so the ranking row is the :target and gets its mark and "Hele prisen time for time".
    return (
      <a href={`/netselskaber#${carried.slug}`} className={className} {...rest}>
        {children}
      </a>
    );
  const href = !carried ? PLAIN[to] : to === "home" ? `/${carried.hash}` : `/metode?selskab=${carried.slug}`;
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

/** On a company page: the site's links carry this company unless the visitor chose one in this tab (`carryPage`). */
export function CarryCompany({ slug }: { slug: string }) {
  useEffect(() => carryPage(slug), [slug]);
  return null;
}
