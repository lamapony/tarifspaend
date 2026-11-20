"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CompanyPicker } from "@/components/CompanyPicker";
import { AnswerFigures } from "@/components/AnswerFigures";
import { CheckLine, CompanyFlags } from "@/components/CompanyFlags";
import { MoveBlock } from "@/components/MoveBlock";
import { SourceLine } from "@/components/SourceLine";
import { TariffChart } from "@/components/TariffChart";
import { ADDRESS_FINDER_URL } from "@/lib/constants";
import { chargeDate, dayProfile, rowForSeason, shownRow } from "@/lib/cost";
import { data, DEFAULT_COMPANY } from "@/lib/data";
import { dateDa, fixed, periodDa } from "@/lib/format";
import { currentRow } from "@/lib/tariff-core.mjs";
import { isStale, daysBetween } from "@/lib/today";
import { useToday } from "@/lib/useToday";
import type { Company } from "@/lib/types";
import { NOTICE } from "@/lib/ui";

type Season = "vinter" | "sommer";
const STATUS_TEXT = { current: "gælder nu", upcoming: "kommende", expired: "udløbet" } as const;
const SHORT_MONTHS = ["jan.", "feb.", "mar.", "apr.", "maj", "jun.", "jul.", "aug.", "sep.", "okt.", "nov.", "dec."];
/**
 * A row's season follows the month it starts in (docs/MODEL.md). When most of the row's months belong to the other
 * season (Kimbrer: 1 September to 31 December, "sommer"), the season name contradicts the calendar, so the row is
 * named by its months instead: "sep.–dec. 2026". Null when the season name fits.
 */
function monthsLabel(row: { validFrom: string; validTo: string | null }, season: Season): string | null {
  const [y0, m0] = row.validFrom.split("-").map(Number);
  if (!row.validTo) return null;
  const last = new Date(`${row.validTo}T00:00:00Z`);
  last.setUTCDate(last.getUTCDate() - 1);
  const y1 = last.getUTCFullYear();
  const m1 = last.getUTCMonth() + 1;
  const months: number[] = [];
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? ((m = 1), y++) : m++) months.push(m);
  const fits = months.filter((m) => (m >= 4 && m <= 9 ? "sommer" : "vinter") === season).length;
  if (fits * 2 >= months.length) return null;
  return `${SHORT_MONTHS[m0 - 1]}${y0 !== y1 ? ` ${y0}` : ""}–${SHORT_MONTHS[m1 - 1]} ${y1}`;
}

function seasonTag(r: { row: { validFrom: string }; status: "current" | "upcoming" | "expired" }) {
  if (r.status === "current") return "nu";
  const [y, m] = r.row.validFrom.split("-").map(Number);
  return r.status === "upcoming" ? `fra ${SHORT_MONTHS[m - 1]} ${y}` : `udløbet`;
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
        <details className="mt-3 text-[16px]">
          <summary className="flex min-h-11 cursor-pointer items-center text-accent">Ved du ikke, hvilket netselskab du har?</summary>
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
                          onClick={() => choose(c)}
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

      <section
        aria-labelledby="result"
        className="-mx-4 mt-4 border-y border-border bg-surface px-4 py-5 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h2 id="result" className="text-[20px] font-semibold leading-tight">
              {company.name}
            </h2>
            <p className="text-[14px] text-muted">
              {company.zone}, {company.zone === "DK1" ? "Vestdanmark" : "Østdanmark"}
            </p>
          </div>
          {winter && summer && (
            <div role="radiogroup" aria-label="Sæson" className="flex rounded-full border border-border p-1">
              {([["vinter", winter], ["sommer", summer]] as const).map(([s, r]) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={shownSeason === s}
                  onClick={() => choose(company, s)}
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
        {shown && profile ? (
          <>
            {shown.status !== "current" && (
              <p className={`mt-3 ${NOTICE}`} data-testid="season-note">
                {shown.status === "upcoming" ? "Kommende" : "Udløbet"} {shownSeason}tarif, gyldig fra {dateDa(shown.row.validFrom)}, med spotgennemsnittet fra{" "}
                {dateDa(data.spot.from)} til {dateDa(data.spot.to)}. Den viser forskellen i nettarif, ikke en egentlig {shownSeason}pris.
              </p>
            )}
            <AnswerFigures profile={profile} />
            <TariffChart
              key={`${company.number}-${shown.row.validFrom}`}
              profile={profile}
              spot={spot}
              chargeDate={chargeDate(shown.row, date)}
              idPrefix="home"
              notes={
                <>
                  <p data-testid="validity">
                    <span className="font-semibold">Tarif:</span> «{shown.row.note ?? shown.row.code}» ({shown.row.code}), {STATUS_TEXT[shown.status]}, gyldig {periodDa(shown.row.validFrom, shown.row.validTo)}.{" "}
                    <Link href={`/netselskab/${company.slug}`}>Alle perioder for {company.name}</Link>
                  </p>
                  <CheckLine company={company} row={shown.row} />
                  {inForce && isStale(data.asOf, today) && (
                    <p data-testid="data-age">
                      Prislisten er {daysBetween(data.asOf, today as string)} dage gammel (hentet {dateDa(data.asOf)}). Nyere tariffer er ikke med.
                    </p>
                  )}
                </>
              }
            />
            <SourceLine
              kinds={["pricelist", "spot"]}
              note={`Energinets tariffer (40000, 41000) og elafgift (EA-001) fra samme prisliste. Spotprisen er et dateret gennemsnit for ${company.zone}, ikke dagens pris. Elselskabets eget tillæg og abonnementer er ikke med.`}
            />
          </>
        ) : (
          <p className="mt-4 text-[16px]">Der findes ingen offentliggjort C-tarif for {company.name} i prislisten.</p>
        )}
      </section>

      {shown && profile && (
        <MoveBlock
          company={company}
          profile={profile}
          tariffName={(() => {
            const months = monthsLabel(shown.row, shownSeason);
            return months ? `tariffen for ${months}` : `${shownSeason}tariffen`;
          })()}
          date={date}
        />
      )}
    </div>
  );
}
