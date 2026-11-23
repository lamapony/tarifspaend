"use client";

import { useMemo } from "react";
import { useNamedCompany } from "@/lib/carried";

type Row = { slug: string; name: string; rank: number | null; peak: string | null };

/**
 * The ranking's "find your company" jump (ROUNDS.md, open after v2-r2, item 4). A visitor who opens the ranking from the
 * header or a search had to scroll up to three phone screens to find their row among 35. Picking the company here sets
 * the row as the address's hash, so the browser brings it into view and marks it (`:target`, with "Hele prisen time for
 * time"), exactly as "Sammenlign med de andre" does; Back returns to the top. The status line says the rank and figure
 * for screen readers, since focus stays in the select. Nothing stored; without JavaScript the control is hidden.
 */
export function FindRow({ rows, ranked }: { rows: Row[]; ranked: number }) {
  // A phone's picker wheel is scanned by name, not by rank.
  const sorted = useMemo(() => [...rows].sort((a, b) => a.name.localeCompare(b.name, "da")), [rows]);
  const named = useNamedCompany(rows);
  return (
    <div data-find-row className="mb-4">
      {/* The select needs JavaScript to jump; without it the ranking is plain and scrolls as before. */}
      <noscript>
        <style dangerouslySetInnerHTML={{ __html: "[data-find-row]{display:none}" }} />
      </noscript>
      <label htmlFor="find-row" className="block text-[1rem] font-semibold">
        Find dit netselskab i listen
      </label>
      <select
        id="find-row"
        className="mt-1 block h-12 w-full max-w-[24rem] rounded-[10px] border border-border bg-surface px-3 text-[1rem] text-foreground"
        value={named?.slug ?? ""}
        aria-describedby="find-row-status"
        onChange={(e) => {
          // The hash, not a scroll call: the browser then scrolls with the row's scroll margin and applies :target.
          if (e.target.value) window.location.hash = e.target.value;
        }}
      >
        <option value="">Vælg netselskab</option>
        {sorted.map((r) => (
          <option key={r.slug} value={r.slug}>
            {r.name}
          </option>
        ))}
      </select>
      <p id="find-row-status" role="status" className="sr-only">
        {named
          ? named.rank !== null
            ? `${named.name} er nr. ${named.rank} af ${ranked}, ${named.peak} kr./kWh kl. 18–19, ekskl. moms.`
            : `${named.name} er ikke rangeret.`
          : ""}
      </p>
    </div>
  );
}
