"use client";

import Link from "next/link";
import { Fragment } from "react";
import { data } from "@/lib/data";
import { dateDa, lastDayDa } from "@/lib/format";
import { daysBetween, isStale } from "@/lib/today";
import { NOTICE } from "@/lib/ui";
import { useToday } from "@/lib/useToday";

/**
 * For static pages that are built on the snapshot date (asOf): says so once the visitor's own date has moved on.
 * - `validTo`: end (exclusive) of the row the page presents as in force. Once today reaches it, the page says the row
 *   has ended and points at the published row further down that is in force on the visitor's date (`later`, the rows
 *   after it), or else at the next one to start. The link opens "Flere perioder" when the row sits inside it.
 * - `ended`: the rows a list presents (leaderboard), one per company. Once some have ended, the notice names those
 *   companies with a link to their page, so a visitor can tell whether their own row is one of them.
 * Otherwise, when the snapshot is older than STALE_AFTER_DAYS, a plain "fetched N days ago" line. Nothing before mount.
 */
export type ListedRow = { name: string; slug: string; validTo: string | null; nextFrom: string | null };
/** A published row listed further down the company page, with the id of its block (periodId). */
export type LaterRow = { validFrom: string; validTo: string | null; id: string };

/** An in-page link to a period block; opens the closed "Flere perioder" around it first, so the jump lands on it. */
function PeriodLink({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <a
      href={`#${id}`}
      onClick={() => {
        const details = document.getElementById(id)?.closest("details");
        if (details && !details.open) details.open = true;
      }}
    >
      {children}
    </a>
  );
}

const endedOn = (rows: ListedRow[] | undefined, today: string) => (rows ?? []).filter((r) => r.validTo !== null && r.validTo <= today);

export function SnapshotNotice({ validTo, later, ended: listed }: { validTo?: string | null; later?: LaterRow[]; ended?: ListedRow[] }) {
  const { today } = useToday(data.asOf);
  if (today === null || today <= data.asOf) return null;
  const cls = `mt-3 ${NOTICE}`;
  if (validTo && today >= validTo) {
    // Decided on the visitor's date, not on the first row after the one shown: with Aal's few-day slices that row may
    // have ended as well, and the row in force may be the fourth one down.
    const now = later?.find((r) => r.validFrom <= today && (r.validTo === null || today < r.validTo));
    const next = later?.find((r) => r.validFrom > today);
    return (
      <p className={cls} data-testid="row-ended" role="status">
        Tariffen i grafen gjaldt til og med {lastDayDa(validTo)}.{" "}
        {now ? (
          <>
            Fra {dateDa(now.validFrom)} gælder en ny tarif: <PeriodLink id={now.id}>se den under «Gælder nu» nedenfor</PeriodLink>.
          </>
        ) : next ? (
          <>
            Den næste offentliggjorte tarif gælder fra {dateDa(next.validFrom)}: <PeriodLink id={next.id}>se den under «Kommende» nedenfor</PeriodLink>.
          </>
        ) : later && later.length > 0 ? (
          `Prislisten hentet ${dateDa(data.asOf)} har ingen tarif, der gælder i dag. Tjek selskabets eget prisblad.`
        ) : (
          `Prislisten hentet ${dateDa(data.asOf)} har ingen nyere tarif for selskabet. Tjek selskabets eget prisblad.`
        )}
      </p>
    );
  }
  const ended = endedOn(listed, today);
  if (ended.length > 0) {
    const one = ended.length === 1 ? ended[0] : null;
    // A published row after the ended one (in force already, or after a gap of a few days, as Aal's weekly slices).
    const newer = ended.every((r) => r.nextFrom !== null);
    return (
      <p className={cls} data-testid="rows-ended" role="status">
        {one ? (
          <>
            Tariffen i listen for <Link href={`/netselskab/${one.slug}`} prefetch={false}>{one.name}</Link> gjaldt til og med {lastDayDa(one.validTo)}.{" "}
            {one.nextFrom === null
              ? `Prislisten hentet ${dateDa(data.asOf)} har ingen nyere tarif for selskabet.`
              : one.nextFrom <= today
                ? `Fra ${dateDa(one.nextFrom)} gælder en ny tarif; den står på selskabets side.`
                : `Den næste offentliggjorte tarif gælder fra ${dateDa(one.nextFrom)}; den står på selskabets side.`}
          </>
        ) : (
          <>
            For {ended.length} selskaber er tariffen i listen ikke længere gældende:{" "}
            {ended.map((r, i) => (
              <Fragment key={r.slug}>
                {i === 0 ? "" : i === ended.length - 1 ? " og " : ", "}
                <Link href={`/netselskab/${r.slug}`} prefetch={false}>{r.name}</Link>
              </Fragment>
            ))}
            . {newer ? "Selskabernes sider viser den næste offentliggjorte tarif." : "Selskabernes sider viser, om der er en nyere tarif."}
          </>
        )}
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

/**
 * The labels under a leaderboard name. The row's validity is decided on the visitor's date: a row that has ended says
 * "Gjaldt til og med …" (also a long row, which otherwise has no date on it), a short one still in force "Gyldig til og
 * med …". The static HTML and the first render use the snapshot date, so hydration matches.
 */
export function RowNotes({ before, after, validTo, short, className }: { before: string[]; after: string[]; validTo: string | null; short: boolean; className?: string }) {
  const { today } = useToday(data.asOf);
  const ended = today !== null && validTo !== null && validTo <= today;
  const validity = ended ? `Gjaldt til og med ${lastDayDa(validTo)}` : short && validTo ? `Gyldig til og med ${lastDayDa(validTo)}` : null;
  const notes = [...before, ...(validity ? [validity] : []), ...after];
  if (notes.length === 0) return null;
  return (
    <span className={className} data-testid={ended ? "row-ended-label" : undefined}>
      {notes.join(". ")}.
    </span>
  );
}
