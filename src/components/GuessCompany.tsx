"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OUTLINE_BUTTON } from "@/lib/ui";

/** Edit distance (insert, delete, replace), for matching a mistyped company address against the real ones. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

/**
 * On the 404: the company page the visitor most likely meant, guessed in the browser from the address they typed (no
 * request leaves the page). Nothing is shown when no slug is reasonably close.
 */
export function GuessCompany({ companies }: { companies: { slug: string; name: string }[] }) {
  const [guess, setGuess] = useState<{ slug: string; name: string } | null>(null);
  useEffect(() => {
    const last = decodeURIComponent(window.location.pathname).toLowerCase().replace(/\/+$/, "").split("/").pop() ?? "";
    const typed = last.replace(/[^a-z0-9æøå-]/g, "").replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa");
    if (typed.length < 3) return;
    let best: { slug: string; name: string } | null = null;
    let bestScore = Infinity;
    for (const c of companies) {
      // A typed prefix ("radius") counts as a near match of "radius-elnet".
      const d = c.slug.startsWith(typed) ? 0 : Math.min(distance(typed, c.slug), distance(typed, c.slug.split("-")[0]) + 1);
      if (d < bestScore) {
        bestScore = d;
        best = c;
      }
    }
    if (best && bestScore <= Math.max(2, Math.floor(typed.length / 3))) setGuess(best);
  }, [companies]);
  if (!guess) return null;
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[1rem]" data-testid="guess">
      Mente du{" "}
      <Link href={`/netselskab/${guess.slug}`} className={OUTLINE_BUTTON}>
        {guess.name}
      </Link>
    </p>
  );
}
