"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CompanyPicker } from "@/components/CompanyPicker";
import { AnswerFigures } from "@/components/AnswerFigures";
import { CheckLine, CompanyFlags } from "@/components/CompanyFlags";
import { MOVE_SOURCE_NOTE, MoveBlock } from "@/components/MoveBlock";
import { SourceLine } from "@/components/SourceLine";
import { ChartNotes, TariffChart } from "@/components/TariffChart";
import { ADDRESS_FINDER_URL } from "@/lib/constants";
import { chargeDate, dayProfile, monthsLabel, rowForSeason, SHORT_MONTHS_DA, shownRow } from "@/lib/cost";
import { data, DEFAULT_COMPANY } from "@/lib/data";
import { dateDa, fixed, periodDa } from "@/lib/format";
import { currentRow } from "@/lib/tariff-core.mjs";
import { isStale, daysBetween } from "@/lib/today";
import { useToday } from "@/lib/useToday";
import type { Company } from "@/lib/types";
import { NOTICE } from "@/lib/ui";

type Season = "vinter" | "sommer";
const PANEL = "-mx-4 mt-4 border-y border-border bg-surface px-4 py-5 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6";
const CHART_NOTE = "Energinets tariffer (40000, 41000) og elafgift (EA-001) fra samme prisliste.";
const STATUS_TEXT = { current: "gælder nu", upcoming: "kommende", expired: "udløbet" } as const;
function seasonTag(r: { row: { validFrom: string }; status: "current" | "upcoming" | "expired" }) {
  if (r.status === "current") return "nu";
  const [y, m] = r.row.validFrom.split("-").map(Number);
  return r.status === "upcoming" ? `fra ${SHORT_MONTHS_DA[m - 1]} ${y}` : `udløbet`;
}

function readHash(): { slug?: string; season?: Season } {
  if (typeof window === "undefined") return {};
  const p = new URLSearchParams(window.location.hash.slice(1));
  const season = p.get("saeson");
  return { slug: p.get("selskab") ?? undefined, season: season === "sommer" || season === "vinter" ? season : undefined };
}

export function Explorer() {
  const byNumber = useMemo(() => new Map(data.companies.map((c) => [c.number, c])), []);
  const [company, setCompany] = useState<Company>(byNumber.get(DEFAULT_COMPANY) ?? data.companies[0]);
  // null = no explicit choice: show the row in force now, whatever season its start date falls in.
  const [season, setSeason] = useState<Season | null>(null);
  const [kommune, setKommune] = useState("");
  const helper = useRef<HTMLDetailsElement>(null);
  // The selected hour, shared by the chart's readout and the note list; back to 18 whenever the company or row changes.
  const [hourState, setHourState] = useState<{ key: string; hour: number }>({ key: "", hour: 18 });

  // The visitor's Danish date (the snapshot date until mounted): "gælder nu" and "de næste N uger" are decided on it.
  const { date, today } = useToday(data.asOf);

  // The link (#selskab=…&saeson=…) on load and on every hash change (back/forward, an edited URL, an in-page link).
  useEffect(() => {
    const apply = () => {
      const h = readHash();
      const c = data.companies.find((x) => x.slug === h.slug);
      if (c) setCompany(c);
      setSeason(h.season ?? null);
      document.documentElement.removeAttribute("data-hash-pending"); // set by the inline script in app/page.tsx
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  const choose = (c: Company, s: Season | null = season) => {
    setCompany(c);
    setSeason(s);
    history.replaceState(null, "", `#selskab=${c.slug}${s ? `&saeson=${s}` : ""}`);
  };

  const winter = rowForSeason(company, "vinter", date);
  const summer = rowForSeason(company, "sommer", date);
  const shown = shownRow(company, season, date);
  const shownSeason = shown?.season ?? "vinter";
  const inForce = currentRow(company.rows, date);
  const spot = data.spot.zones[company.zone];
  const profile = shown ? dayProfile(shown.row, spot, data.energinet, date) : null;
  const rowKey = `${company.number}-${shown?.row.validFrom ?? ""}`;
  const hour = hourState.key === rowKey ? hourState.hour : 18;
  const setHour = (h: number) => setHourState({ key: rowKey, hour: h });
  // The next published row after the one shown (any season), so a January change is not hidden behind "Sommer (fra apr.)".
  const nextRow = shown ? (company.rows.find((r) => r.validFrom > shown.row.validFrom) ?? null) : null;
  const kom = data.kommuner.list.find((k) => k.code === kommune);
  const komTotal = kom ? kom.companies.reduce((a, b) => a + b.mps, 0) : 0;

  return (
    <div data-explorer>
      <section aria-labelledby="pick" className="mt-5">
        <h2 id="pick" className="sr-only">Vælg netselskab</h2>
        <CompanyPicker companies={data.companies} value={company} onChange={(c) => choose(c)} />
        <noscript>
          <p className="mt-3 border-l-[3px] border-border pl-3 text-[14px]">
            Uden JavaScript kan du ikke skifte selskab her, så siden viser {company.name}. Hvert netselskab har sin egen side, der virker uden JavaScript:{" "}
            <a href="/netselskaber">se alle netselskaber</a>.
          </p>
        </noscript>
        <details ref={helper} className="group mt-1 text-[16px]">
          {/* Same disclosure marker as "Se alle 24 timer som tabel". */}
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-accent [&::-webkit-details-marker]:hidden">
            <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">▸</span>
            Ved du ikke, hvilket netselskab du har?
          </summary>
          <div className="mt-1 space-y-3 rounded-[10px] border border-border bg-surface p-4">
            <p className="text-[14px] text-muted">
              Postnummeret afgør ikke netselskabet. Den sikre vej er adressesøgningen hos Green Power Denmark:{" "}
              <a href={ADDRESS_FINDER_URL} target="_blank" rel="noopener noreferrer">
                Find netselskab ud fra adresse
              </a>{" "}
              (åbner elnet.dk). Her kan du se, hvilke netselskaber der har målere i din kommune.
            </p>
            <label htmlFor="kommune" className="block font-semibold">
              Kommune
            </label>
            <select
              id="kommune"
              className="block h-12 w-full rounded-[10px] border border-border bg-surface px-3 text-[16px] text-foreground"
              value={kommune}
              onChange={(e) => setKommune(e.target.value)}
            >
              <option value="">Vælg kommune</option>
              {data.kommuner.list.map((k) => (
                <option key={k.code} value={k.code}>
                  {k.name}
                </option>
              ))}
            </select>
            {kom && (
              <div data-testid="kommune-result">
                <ul className="space-y-1">
                  {kom.companies.map((x) => {
                    const c = byNumber.get(x.number);
                    if (!c) return null;
                    const share = (x.mps / komTotal) * 100;
                    return (
                      <li key={x.number} className="flex items-center justify-between gap-3">
                        <span>
                          {c.name}{" "}
                          <span className="text-[14px] text-muted">
                            <span data-figure="mps">{x.mps.toLocaleString("da-DK")}</span> målere ({share < 1 ? "under 1" : fixed(share, 0)} %)
                          </span>
                        </span>
                        <button
                          type="button"
                          className="min-h-11 shrink-0 rounded-full border border-accent px-4 text-[14px] font-semibold text-accent hover:bg-accent-soft"
                          onClick={() => {
                            choose(c);
                            // The answer is below the open helper: close it and move to the result (focus for screen readers).
                            if (helper.current) helper.current.open = false;
                            requestAnimationFrame(() => {
                              const h = document.getElementById("result");
                              const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                              h?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
                              h?.focus({ preventScroll: true });
                            });
                          }}
                          aria-label={`Vælg ${c.name}`}
                        >
                          Vælg
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <SourceLine kinds={["kommuner"]} note="Antal forbrugsmålere (E17) pr. netselskab i kommunen. Kommunenavne: Danmarks Statistik." />
              </div>
            )}
          </div>
        </details>
      </section>

      {(() => {
        const headEl = (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h2 id="result" tabIndex={-1} className="scroll-mt-4 text-[20px] font-semibold leading-tight outline-none">
                  {company.name}
                </h2>
                <p className="text-[14px] text-muted">
                  {company.zone}, {company.zone === "DK1" ? "Vestdanmark" : "Østdanmark"}
                </p>
              </div>
              {winter && summer && (
                <div role="radiogroup" aria-label="Sæson" className="flex rounded-full border border-border p-1">
                  {/* Ordered by date, so the row in force (or the nearer one) always comes first. */}
                  {/* ARIA radio group: one tab stop (the checked option), arrow keys move and select. */}
                  {([["vinter", winter], ["sommer", summer]] as const)
                    .slice()
                    .sort((a, b) => (a[1].row.validFrom < b[1].row.validFrom ? -1 : 1))
                    .map(([s, r], _i, all) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={shownSeason === s}
                      tabIndex={shownSeason === s ? 0 : -1}
                      onClick={() => choose(company, s)}
                      onKeyDown={(e) => {
                        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
                        e.preventDefault();
                        const other = all.find(([x]) => x !== s)![0];
                        choose(company, other);
                        const group = e.currentTarget.parentElement;
                        requestAnimationFrame(() => group?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
                      }}
                      className={`min-h-11 rounded-full px-3 text-[14px] ${shownSeason === s ? "bg-accent font-semibold text-accent-fg" : "text-foreground"}`}
                    >
                      {(() => {
                        const months = monthsLabel(r.row, s);
                        return months ? months.charAt(0).toUpperCase() + months.slice(1) : s === "vinter" ? "Vinter" : "Sommer";
                      })()}{" "}
                      <span className="font-normal">({seasonTag(r)})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <CompanyFlags company={company} row={shown?.row ?? null} date={date} compact />

            {!inForce && company.rows.length > 0 && (
              <p className={`mt-3 ${NOTICE}`} data-testid="no-current" role="status">
                Prislisten hentet {dateDa(data.asOf)} har ingen C-tarif for {company.name}, der gælder {dateDa(date)}. Tjek selskabets eget prisblad.
              </p>
            )}
            {shown && profile && (
              <>
                {shown.status !== "current" && (
                  <p className={`mt-3 ${NOTICE}`} data-testid="season-note">
                    {shown.status === "upcoming" ? "Kommende" : "Udløbet"} {shownSeason}tarif, gyldig fra {dateDa(shown.row.validFrom)}, med spotgennemsnittet fra{" "}
                    {dateDa(data.spot.from)} til {dateDa(data.spot.to)}. Den viser forskellen i nettarif, ikke en egentlig {shownSeason}pris.
                  </p>
                )}
              </>
            )}
          </>
        );
        if (!shown || !profile)
          return (
            <section aria-labelledby="result" className={PANEL}>
              {headEl}
              <p className="mt-4 text-[16px]">Der findes ingen offentliggjort C-tarif for {company.name} i prislisten.</p>
            </section>
          );
        const tariffNote = (
          <>
            <p data-testid="validity">
              <span className="font-semibold">Tarif:</span> «{shown.row.note ?? shown.row.code}» ({shown.row.code}), {STATUS_TEXT[shown.status]}, gyldig {periodDa(shown.row.validFrom, shown.row.validTo)}.
              {nextRow && <> Næste offentliggjorte tarif gælder fra {dateDa(nextRow.validFrom)}.</>}{" "}
              <Link href={`/netselskab/${company.slug}`}>Alle perioder for {company.name}</Link>
            </p>
            <CheckLine company={company} row={shown.row} />
            {inForce && isStale(data.asOf, today) && (
              <p data-testid="data-age">
                Prislisten er {daysBetween(data.asOf, today as string)} dage gammel (hentet {dateDa(data.asOf)}). Nyere tariffer er ikke med.
              </p>
            )}
          </>
        );
        const tariffName = (() => {
          const months = monthsLabel(shown.row, shownSeason);
          return months ? `tariffen for ${months}` : `${shownSeason}tariffen`;
        })();
        const chart = (notesApart: boolean, tall = false, layout?: { root?: string; plot?: string; readout?: string }) => (
          <TariffChart
            profile={profile}
            spot={spot}
            chargeDate={chargeDate(shown.row, date)}
            idPrefix="home"
            zone={company.zone}
            hour={hour}
            onHour={setHour}
            notesApart={notesApart}
            tall={tall}
            layout={layout}
            notes={tariffNote}
          />
        );
        const notesEl = (className = "") => (
          <ChartNotes className={className} hour={hour} spot={spot} zone={company.zone} chargeDate={chargeDate(shown.row, date)}>
            {tariffNote}
          </ChartNotes>
        );
        const source = <SourceLine kinds={["pricelist", "spot"]} note={`${CHART_NOTE} ${MOVE_SOURCE_NOTE}`} />;

        // Reader order (redesign v2-r1, variant A): the finding and the two figures, the chart and its readout, the
        // calculator, then the notes and one Kilde. From 1024 px three columns (the two-column idea adopted from variant
        // B): row 1 holds the answer and the plot; row 2 the calculator, the readout and the notes side by side, their
        // hairlines level; row 3 the Kilde. The chart's root dissolves into this grid (`lg:contents`), so phones keep the
        // block order and no element is rendered twice.
        return (
          <section
            aria-labelledby="result"
            className={`${PANEL} lg:grid lg:grid-cols-[minmax(0,24rem)_minmax(0,21rem)_minmax(0,1fr)] lg:items-start lg:gap-x-10`}
          >
            <div className="lg:col-start-1 lg:row-start-1">
              {headEl}
              <div className="mt-5">
                <AnswerFigures profile={profile} finding />
              </div>
            </div>
            {chart(true, true, {
              root: "lg:contents",
              plot: "lg:col-span-2 lg:col-start-2 lg:row-start-1",
              readout: "lg:col-start-2 lg:row-start-2 lg:max-w-none",
            })}
            <MoveBlock
              company={company}
              profile={profile}
              tariffName={tariffName}
              date={date}
              embedded
              className="mt-6 border-t border-border pt-6 lg:col-start-1 lg:row-start-2"
            />
            <div className="mt-8 border-t border-border pt-6 lg:col-start-3 lg:row-start-2 lg:mt-6 lg:pt-4">
              <h3 className="text-[16px] font-semibold">Om tallene</h3>
              {notesEl("mt-2")}
            </div>
            <div className="lg:col-span-3 lg:row-start-3">{source}</div>
          </section>
        );
      })()}
    </div>
  );
}
