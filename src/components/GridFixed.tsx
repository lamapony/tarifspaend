"use client";

import Link from "next/link";
import { useNamedCompany } from "@/lib/carried";
import { GRID_FIXED } from "@/lib/constants";

type Named = { slug: string; name: string };

/**
 * Funnel 2026-11-24 (5): a ranking invites "can I switch to a cheaper one?". The grid company follows the home, so the line
 * says so, with its source, and points at what the reader can change: when the power is used ("Flyt forbruget").
 *
 * On the ranking. The calculator link carries the company the row hash or this tab names (as the closing link does);
 * without one it opens the preset's calculator (`/#vis=flyt`), where the preset is still called a preset. The company page
 * says the same sentence after its chart, above its own "Beregn besparelsen".
 */
export function GridFixed({ companies, className = "" }: { companies: Named[]; className?: string }) {
  const c = useNamedCompany(companies);
  return (
    <div className={className} data-testid="grid-fixed">
      <GridFixedText />
      <p>
        <Link
          href={c ? `/#selskab=${c.slug}&vis=flyt` : "/#vis=flyt"}
          prefetch={false}
          className="inline-flex min-h-11 items-center"
          data-testid="grid-fixed-flyt"
        >
          <span>
            Beregn, hvad du sparer
            {c && <span className="sr-only"> hos {c.name}</span>}
          </span>
        </Link>
      </p>
    </div>
  );
}

/** The sentence itself, with its source; the company page uses it after its chart, above its own calculator button. */
export function GridFixedText({ className }: { className?: string }) {
  return (
    <p className={className} data-testid="grid-fixed-text">
      Du kan ikke selv vælge netselskab: der er kun ét, som ejer kablerne ved din bolig (
      <a href={GRID_FIXED.url} target="_blank" rel="noopener noreferrer">
        forbrug.dk
      </a>
      ). Men du kan flytte forbruget til timer med lav nettarif.
    </p>
  );
}
