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
  // A thin warn rule, not a filled block (the warm fill means the 17–21 band) and ink text (warm text would sit next to
  // the nettarif orange).
  const cls = "mt-3 border-l-[3px] border-warn pl-3 text-[14px] text-foreground";
  if (validTo && today >= validTo) {
    return (
      <p className={cls} data-testid="row-ended" role="status">
        Tariffen i grafen gjaldt til og med {lastDayDa(validTo)}.{" "}
        {nextFrom && nextFrom <= today
          ? `Fra ${dateDa(nextFrom)} gælder en ny tarif; den står under «Kommende» nedenfor.`
          : `Prislisten hentet ${dateDa(data.asOf)} har ingen nyere tarif for selskabet. Tjek selskabets eget prisblad.`}
      </p>
    );
  }
  const ended = (expiries ?? []).filter((e) => e !== null && e <= today).length;
  if (ended > 0) {
    return (
      <p className={cls} data-testid="rows-ended" role="status">
        For {ended} {ended === 1 ? "selskab" : "selskaber"} er tariffen i listen ikke længere gældende; den aktuelle tarif står på selskabets side.
      </p>
    );
  }
  if (isStale(data.asOf, today)) {
    return (
      <p className={cls} data-testid="data-age" role="status">
        Prislisten er {daysBetween(data.asOf, today)} dage gammel (hentet {dateDa(data.asOf)}). Nyere tariffer er ikke med.
      </p>
    );
  }
  return null;
}
