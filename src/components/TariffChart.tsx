"use client";

import { useState } from "react";
import { Dec, fracLen } from "@/components/Dec";
import { band, type Components } from "@/lib/cost";
import { data } from "@/lib/data";
import { dateDa, fixed, hourRange, hh, periodDa, published } from "@/lib/format";
import { currentRow, hourlyPrices } from "@/lib/tariff-core.mjs";
import type { HourStat } from "@/lib/types";

export const SERIES = [
  { key: "grid", label: "Nettarif", color: "var(--s-grid)" },
  { key: "spot", label: "Spotpris, gennemsnit", color: "var(--s-spot)" },
  { key: "energinet", label: "Energinet", color: "var(--s-energinet)" },
  { key: "elafgift", label: "Elafgift", color: "var(--s-elafgift)" },
  { key: "moms", label: "Moms (25 %)", color: "var(--s-moms)" },
] as const;
type Key = (typeof SERIES)[number]["key"];

/** The two hours of the answer figures: the evening peak and the night reference. */
const PEAK = 18;
const NIGHT = 2;

const BAND_LABEL = { lavlast: "lavlast", højlast: "højlast", spidslast: "spidslast" } as const;

function niceMax(v: number) {
  const steps = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  return steps.find((s) => s >= v) ?? Math.ceil(v);
}

/**
 * 24 stacked columns (kr./kWh incl. moms), nettarif at the bottom. The selected hour is read out below the chart; the
 * readout doubles as the legend. Bars are visual; the 44 px prev/next buttons are the controls. A full table follows.
 */
export function TariffChart({
  profile,
  spot,
  chargeDate,
  idPrefix,
  initialHour = 18,
  notes,
  zone,
  hour: hourProp,
  onHour,
  notesApart = false,
  tall = false,
  layout,
}: {
  profile: Components[];
  spot: HourStat[];
  /** The day Energinet's charges in `profile` were read for (cost.ts chargeDate); names the elafgift row in the note. */
  chargeDate: string;
  idPrefix: string;
  initialHour?: number;
  /** Validity and cross-check lines from the page: shown in the same note group as the hour's spot and elafgift notes. */
  notes?: React.ReactNode;
  /** Elspot zone of the spot average (named in the Spot note). */
  zone: string;
  /** Controlled selected hour (the page renders <ChartNotes> elsewhere and needs the same hour). */
  hour?: number;
  onHour?: (h: number) => void;
  /** The page shows the note list itself (<ChartNotes>), so the readout takes the block alone. */
  notesApart?: boolean;
  /** A taller plot where the chart has a column of its own (wide screens). */
  tall?: boolean;
  /** Wide-screen placement: the root can dissolve (`lg:contents`) so the plot and the readout become cells of the page's
      grid. Phones keep the plain block order. */
  layout?: { root?: string; plot?: string; readout?: string };
}) {
  const [ownHour, setOwnHour] = useState(initialHour);
  const hour = hourProp ?? ownHour;
  const setHour = (h: number) => (onHour ? onHour(h) : setOwnHour(h));
  const totals = profile.map((p) => p.total);
  const known = totals.filter((t): t is number => t !== null);
  const minNeg = Math.min(0, ...profile.map((p) => Math.min(0, p.spot ?? 0)));
  const top = niceMax(Math.max(0.5, ...known));
  const range = top - minNeg;
  const ticks = Array.from({ length: Math.round(top / (top > 3 ? 1 : 0.5)) + 1 }, (_, i) => i * (top > 3 ? 1 : 0.5));
  const pct = (v: number) => (v / range) * 100;
  const zeroPct = pct(-minNeg);
  const sel = profile[hour];
  const negativeSpot = profile.some((p) => p.spot !== null && p.spot < 0);
  // One fraction width for every hour, so stepping through the hours never shifts the column.
  const readoutFrac = Math.max(3, ...profile.map((p) => fracLen(published(p.grid))));
  const gridFrac = Math.max(0, ...profile.map((p) => fracLen(published(p.grid))));

  return (
    <div className={layout?.root ?? ""}>
      <div className={`relative mt-12 pl-9 ${layout?.plot ?? ""}`} aria-hidden="true">
        <span className="absolute -top-9 left-0 whitespace-nowrap text-[0.75rem] text-muted">
          kr./kWh inkl. moms, time for time
          {/* The dashed level is named in words (never a mark without a name). */}
          {totals[NIGHT] !== null && totals[PEAK] !== null && (totals[PEAK] as number) > (totals[NIGHT] as number) ? ". Stiplet: kl. 02–03" : ""}
        </span>
        <div className={`relative h-56 sm:h-64 ${tall ? "lg:h-80" : ""}`}>
          {/* spidslast band 17–21 */}
          <div className="absolute inset-y-0 rounded-sm bg-peak forced-color-adjust-none" style={{ left: `${(17 / 24) * 100}%`, width: `${(4 / 24) * 100}%` }} />
          <div className="absolute -top-5 whitespace-nowrap text-[0.75rem] text-muted" style={{ left: `${(19 / 24) * 100}%`, transform: "translateX(-50%)" }}>
            17–21 spidslast
          </div>
          {ticks.map((t) => (
            <div key={t} className="absolute left-0 right-0 border-t border-border" style={{ bottom: `${zeroPct + pct(t)}%` }}>
              <span className="absolute -left-9 w-8 -translate-y-1/2 text-right text-[0.75rem] text-muted">{fixed(t, t % 1 ? 1 : 0)}</span>
            </div>
          ))}
          {/* Forced colours (Windows contrast themes) would erase every bar background; the bars keep their series colours. */}
          <div className="absolute inset-0 flex items-stretch gap-[2px] forced-color-adjust-none">
            {profile.map((p, h) => {
              let up = zeroPct;
              let down = zeroPct;
              return (
                <div
                  key={h}
                  className={`relative flex-1 cursor-pointer ${h === hour ? "rounded-sm outline outline-2 outline-offset-1 outline-accent" : ""}`}
                  onClick={() => setHour(h)}
                  data-hour={h}
                  data-selected={h === hour || undefined}
                >
                  {p.grid === 0 && (
                    // A published 0 nettarif still marks its place at the bottom of the stack (the subject never vanishes).
                    <div className="absolute left-0 right-0 h-[3px]" style={{ bottom: `calc(${zeroPct}% - 4px)`, background: "var(--s-grid)" }} data-zero-grid />
                  )}
                  {SERIES.map((s) => {
                    const v = p[s.key as Key];
                    if (v === null || v === 0) return null;
                    const hgt = pct(Math.abs(v));
                    const style =
                      v > 0 ? { bottom: `${up}%`, height: `calc(${hgt}% - 1px)` } : { bottom: `${down - hgt}%`, height: `calc(${hgt}% - 1px)` };
                    if (v > 0) up += hgt;
                    else down -= hgt;
                    return <div key={s.key} className="absolute left-0 right-0 first:rounded-b-[3px]" style={{ ...style, background: s.color }} />;
                  })}
                </div>
              );
            })}
          </div>
          {/* The finding's geometry: the night price (kl. 02–03) carried across to the evening bar as a dashed level, so the
              gap in the heading reads as a height. Drawn over the bars, so the level crosses them; the two hours are labelled on the x axis. */}
          {totals[NIGHT] !== null && totals[PEAK] !== null && (totals[PEAK] as number) > (totals[NIGHT] as number) && (
            <div
              className="pointer-events-none absolute border-t-2 border-dashed border-foreground/70 forced-color-adjust-none"
              style={{ bottom: `${zeroPct + pct(totals[NIGHT] as number)}%`, left: `${(NIGHT / 24) * 100}%`, width: `${((PEAK + 1 - NIGHT) / 24) * 100}%` }}
              data-night-level
            />
          )}
        </div>
        <div className="mt-1 text-[0.75rem] text-muted">
          <div className="relative h-4 w-full">
            {[0, NIGHT, 6, 12, 17, 21].map((h) => (
              <span key={h} className="absolute -translate-x-0" style={{ left: `${(h / 24) * 100}%` }}>
                {hh(h)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Readout and notes side by side from 640 px (one width each, no empty third); on phones the table toggle comes
          right after the readout's total, then the notes. */}
      <div className={`mt-6 grid gap-x-8 border-t border-border pt-4 ${notesApart ? "sm:max-w-[32rem]" : "sm:grid-cols-2 sm:grid-rows-[auto_1fr]"} ${layout?.readout ?? ""}`}>
      <div className="sm:col-start-1 sm:row-start-1">
        {/* One short line is announced on every hour step, not the whole readout with its buttons. */}
        <p className="sr-only" aria-live="polite" data-testid="hour-announce">
          Kl. {hourRange(hour)}, {BAND_LABEL[band(hour)]}, i alt {sel.total === null ? "mangler" : `${fixed(sel.total)} kr. pr. kWh inkl. moms`}
        </p>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            className="flex size-11 items-center justify-center rounded-full border border-border text-[1.25rem] text-foreground hover:bg-accent-soft"
            onClick={() => setHour((hour + 23) % 24)}
            aria-label="Forrige time"
          >
            ‹
          </button>
          {/* Hour and band on one line, between the two 44 px buttons. */}
          <p className="text-center text-[1rem]">
            <span className="whitespace-nowrap text-[1.25rem] font-semibold">Kl. {hourRange(hour)}</span>{" "}
            <span className="text-[0.875rem] text-muted">{BAND_LABEL[band(hour)]}</span>
          </p>
          <button
            type="button"
            className="flex size-11 items-center justify-center rounded-full border border-border text-[1.25rem] text-foreground hover:bg-accent-soft"
            onClick={() => setHour((hour + 1) % 24)}
            aria-label="Næste time"
          >
            ›
          </button>
        </div>
        <p className="mt-3 flex justify-between text-[0.75rem] text-muted" aria-hidden="true">
          <span>Del af prisen</span>
          <span>kr./kWh</span>
        </p>
        <ul className="mt-1 space-y-1 text-[0.875rem]" aria-label="Fordeling af prisen, kr. pr. kWh">
          {SERIES.map((s) => {
            const v = sel[s.key as Key];
            const text = s.key === "grid" ? published(v) : fixed(v, 3);
            return (
              <li key={s.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <span className="inline-block size-3 rounded-sm forced-color-adjust-none" style={{ background: s.color }} aria-hidden="true" />
                  {s.label}
                </span>
                <span className="tabular-nums">
                  {s.key === "grid" ? (
                    <span data-figure="grid" data-hour={hour}>
                      <Dec v={text} frac={readoutFrac} />
                    </span>
                  ) : (
                    <Dec v={text} frac={readoutFrac} />
                  )}
                </span>
              </li>
            );
          })}
          <li className="flex items-center justify-between gap-3 border-t border-border pt-1 text-[1rem] font-semibold">
            <span>I alt inkl. moms</span>
            <span data-testid="hour-total" className="tabular-nums">
              {sel.total === null ? "Mangler" : <Dec v={fixed(sel.total)} frac={((readoutFrac + 0.5) * 14) / 16 - 0.5} />}
            </span>
          </li>
        </ul>
      </div>

      {/* The toggle stays in the readout's column, right under its total, at every width; the table opens in that column
          (12 px, it fits 320 px) while the notes keep the other column. */}
      <details className="group mt-2 sm:col-start-1 sm:row-start-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[1rem] text-accent [&::-webkit-details-marker]:hidden"><span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">▸</span>Se alle 24 timer som tabel</summary>
        <div className="pb-3">
          {/* Scrolls on its own when enlarged text makes it wider than the column; the page never scrolls sideways. */}
          <div className="overflow-x-auto" role="region" aria-label="Alle 24 timer" tabIndex={0}>
          <table className="w-full text-right text-[0.75rem]" id={`${idPrefix}-table`}>
            <caption className="sr-only">Pris pr. kWh time for time, kr. inkl. moms og fordelt på dele</caption>
            <thead>
              <tr className="border-b border-border text-muted">
                <th scope="col" className="py-1 text-left font-normal">Kl.</th>
                <th scope="col" className="font-normal">Nettarif</th>
                <th scope="col" className="font-normal">Spot</th>
                <th scope="col" className="font-normal">Energinet</th>
                <th scope="col" className="font-normal">Elafgift</th>
                <th scope="col" className="font-normal">Moms</th>
                <th scope="col" className="font-semibold text-foreground">I alt</th>
              </tr>
            </thead>
            <tbody>
              {profile.map((p, h) => (
                <tr key={h} className={`border-b border-border last:border-0 ${band(h) === "spidslast" ? "bg-peak" : ""}`} data-row-hour={h}>
                  <th scope="row" className="py-1 text-left font-normal">{hourRange(h)}</th>
                  <td><span data-figure="grid-table" data-hour={h}><Dec v={published(p.grid)} frac={gridFrac} /></span></td>
                  <td>{fixed(p.spot, 3)}</td>
                  <td>{fixed(p.energinet, 3)}</td>
                  <td>{fixed(p.elafgift, 3)}</td>
                  <td>{fixed(p.moms, 3)}</td>
                  <td className="font-semibold">{fixed(p.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="mt-2 text-left text-[0.75rem] text-muted">
            Kr. pr. kWh. Nettarif som offentliggjort, ekskl. moms. Spot er gennemsnittet for perioden, ekskl. moms. Energinet og elafgift er
            de samme i alle timer. «I alt» er inkl. 25{"\u00a0"}% moms.
            {negativeSpot && (
              <span data-testid="negative-spot-note">
                {" "}I timer med negativ spotpris tegnes spotprisen under nullinjen; søjlen over nul er da summen af de øvrige dele og højere end «I alt».
              </span>
            )}
          </p>
        </div>
      </details>

      {!notesApart && (
        <ChartNotes
          className="mt-3 sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-[4.25rem] sm:self-start"
          hour={hour}
          spot={spot}
          zone={zone}
          chargeDate={chargeDate}
        >
          {notes}
        </ChartNotes>
      )}
      </div>
    </div>
  );
}

/** The note list for the selected hour: Spot, the page's own lines (Tarif, Krydstjek, data age), Elafgift. */
export function ChartNotes({
  hour,
  spot,
  zone,
  chargeDate,
  children,
  className = "",
}: {
  hour: number;
  spot: HourStat[];
  zone: string;
  chargeDate: string;
  children?: React.ReactNode;
  className?: string;
}) {
  // The elafgift line is read from the same EA-001 row the profile uses, never typed into the text.
  const ea = currentRow(data.energinet.elafgift, chargeDate);
  const eaValue = ea ? hourlyPrices(ea.prices)[0] : null;
  return (
    <div className={`space-y-2 text-[0.875rem] text-muted ${className}`} data-testid="chart-notes">
      {spot[hour]?.min !== null && spot[hour]?.min !== undefined && (
        <p>
          <span className="font-semibold">Spot:</span> gennemsnit for {zone} kl. {hourRange(hour)} over {spot[hour].days} dage, {dateDa(data.spot.from)} til{" "}
          {dateDa(data.spot.to)}; laveste dag{" "}
          {fixed(Math.abs(spot[hour].min as number) < 0.5 ? 0 : (spot[hour].min as number) / 1000, 3)}{"\u00a0"}kr., højeste{" "}
          {fixed((spot[hour].max as number) / 1000, 3)}{"\u00a0"}kr. ekskl. moms. Det er ikke dagens pris.
        </p>
      )}
      {children}
      {ea && eaValue !== null && (
        <p data-testid="elafgift-note">
          <span className="font-semibold">Elafgift:</span> <span data-figure="elafgift">{published(eaValue)}</span> kr./kWh ekskl. moms i alle timer, {periodDa(ea.validFrom, ea.validTo)}.
        </p>
      )}
    </div>
  );
}
