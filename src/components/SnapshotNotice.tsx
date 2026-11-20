"use client";

import { data } from "@/lib/data";
import { dateDa, lastDayDa } from "@/lib/format";
import { daysBetween, isStale } from "@/lib/today";
import { useToday } from "@/lib/useToday";

/**
 * For static pages that are built on the snapshot date (asOf): says so once the visitor's own date has moved on.
 * - `validTo`: end (exclusive) of the row the page presents as in force. Once today reaches it, the page says the row
 *   has ended and whether a newer published row is further down (`nextFrom`, its start).
 * - `expiries`: ends of the rows a list presents (leaderboard); counts how many have ended since.
 * Otherwise, when the snapshot is older than STALE_AFTER_DAYS, a plain "fetched N days ago" line. Nothing before mount.
 */
export function SnapshotNotice({ validTo, nextFrom, expiries }: { validTo?: string | null; nextFrom?: string | null; expiries?: (string | null)[] }) {
  const { today } = useToday(data.asOf);
  if (today === null || today <= data.asOf) return null;
  const fetched = `Siden bygger på prislisten hentet ${dateDa(data.asOf)}`;
  if (validTo && today >= validTo) {
    return (
      <p className="mt-3 rounded-md bg-warn-bg px-2 py-1 text-[14px] text-warn" data-testid="row-ended" role="status">
        Tariffen ovenfor gjaldt til og med {lastDayDa(validTo)}.{" "}
        {nextFrom && nextFrom <= today
          ? `Tariffen, der gælder i dag, står under «Kommende» nedenfor. ${fetched}.`
          : `${fetched}, og den har ingen nyere tarif for selskabet. Tjek selskabets eget prisblad.`}
      </p>
    );
  }
  const ended = (expiries ?? []).filter((e) => e !== null && e <= today).length;
  if (ended > 0) {
    return (
      <p className="mt-3 rounded-md bg-warn-bg px-2 py-1 text-[14px] text-warn" data-testid="rows-ended" role="status">
        {fetched}. Siden da er tariffen udløbet for {ended} {ended === 1 ? "selskab" : "selskaber"}; se det enkelte selskabs side for den tarif, der
        gælder nu.
      </p>
    );
  }
  if (isStale(data.asOf, today)) {
    return (
      <p className="mt-3 rounded-md bg-warn-bg px-2 py-1 text-[14px] text-warn" data-testid="data-age" role="status">
        {fetched}, for {daysBetween(data.asOf, today)} dage siden. Tariffer, der er offentliggjort siden da, er ikke med.
      </p>
    );
  }
  return null;
}
