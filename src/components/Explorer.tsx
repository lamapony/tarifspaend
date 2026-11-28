"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CarryLink } from "@/components/CarryLink";
import { CompanyPicker } from "@/components/CompanyPicker";
import { AnswerFigures, shareText } from "@/components/AnswerFigures";
import { AnswerSaving } from "@/components/AnswerSaving";
import { CheckLine, CompanyFlags } from "@/components/CompanyFlags";
import { MOVE_SOURCE_NOTE, MoveBlock } from "@/components/MoveBlock";
import { ShareLink } from "@/components/ShareLink";
import { SourceLine } from "@/components/SourceLine";
import { ChartNotes, TariffChart } from "@/components/TariffChart";
import { setCarried } from "@/lib/carried";
import { ADDRESS_FINDER_URL } from "@/lib/constants";
import { kommuneBySlug, mainCompany, majorCompanies, priceSpread, shareDa, soleCompany } from "@/lib/meters";
import { DEFAULT_MOVE, moveWhat, readMoveParams, shareHash, type MoveInputs } from "@/lib/moveLink";
import { chargeDate, dayProfile, extraCharges, leaderboard, monthsLabel, nextPeakChange, rankLine, rowForSeason, SHORT_MONTHS_DA, shownRow } from "@/lib/cost";
import { data, DEFAULT_COMPANY } from "@/lib/data";
import { dateDa, fixed, periodDa } from "@/lib/format";
import { guessCompanies } from "@/lib/guess";
import { currentRow, hourlyPrices } from "@/lib/tariff-core.mjs";
import { isStale, daysBetween } from "@/lib/today";
import { useToday } from "@/lib/useToday";
import type { Company } from "@/lib/types";
import { NOTICE, OUTLINE_BUTTON, PANEL } from "@/lib/ui";

type Season = "vinter" | "sommer";
const CHART_NOTE = "Energinets tariffer (40000, 41000) og elafgift (EA-001) fra samme prisliste.";
const STATUS_TEXT = { current: "gælder nu", upcoming: "kommende", expired: "udløbet" } as const;
function seasonTag(r: { row: { validFrom: string }; status: "current" | "upcoming" | "expired" }) {
  if (r.status === "current") return "nu";
  const [y, m] = r.row.validFrom.split("-").map(Number);
  return r.status === "upcoming" ? `fra ${SHORT_MONTHS_DA[m - 1]} ${y}` : `udløbet`;
}

// Whether the preset company really has the most metering points in the kommune data (the reason the note gives).
function defaultIsLargest(): boolean {
  const meters = new Map<string, number>();
  for (const k of data.kommuner.list) for (const x of k.companies) meters.set(x.number, (meters.get(x.number) ?? 0) + x.mps);
  const own = meters.get(DEFAULT_COMPANY) ?? 0;
  return own > 0 && [...meters.values()].every((m) => m <= own);
}

/** The state link: the company, and the season only when the visitor chose one (else the row in force on opening). */
const linkHash = (c: Company, s: Season | null) => `#selskab=${c.slug}${s ? `&saeson=${s}` : ""}`;

function readHash(): { ours: boolean; slug?: string; season?: Season; show?: string; move?: MoveInputs | null; kommune?: string } {
  if (typeof window === "undefined") return { ours: false };
  const p = new URLSearchParams(window.location.hash.slice(1));
  const season = p.get("saeson");
  return {
    // A hash that names no company, season or calculation (the skip link's #indhold, an in-page anchor) is not ours to
    // read. "Del linket" from the preset hands over `#flyt=…` without a company (see `shareHash`); the ranking's
    // "Beregn, hvad du sparer" opens the preset's calculator with `#vis=flyt` when no company is named, and the ranking's
    // "Find det ud fra kommune eller adresse" opens the kommune helper with `#vis=kommune`.
    ours: p.has("selskab") || p.has("saeson") || p.has("flyt") || p.get("vis") === "flyt" || p.get("vis") === "kommune",
    slug: p.get("selskab")?.toLowerCase() ?? undefined,
    season: season === "sommer" || season === "vinter" ? season : undefined,
    show: p.get("vis") ?? undefined,
    // The calculator inputs a "Del linket" link carries (&flyt=elbil&kwh=40&gange=5), else null.
    move: readMoveParams(p),
    // A kommune page's "Sammenlign hele prisen" (`#vis=kommune&kommune=aarhus`): the helper opens on that kommune.
    kommune: p.get("kommune")?.toLowerCase() ?? undefined,
  };
}

export function Explorer() {
  const byNumber = useMemo(() => new Map(data.companies.map((c) => [c.number, c])), []);
  // The ranking's own ranks (pr. asOf), for the rank sentence beside "Sammenlign med de andre".
  const board = useMemo(() => leaderboard(data.companies, data.asOf), []);
  const [company, setCompany] = useState<Company>(byNumber.get(DEFAULT_COMPANY) ?? data.companies[0]);
  // null = no explicit choice: show the row in force now, whatever season its start date falls in.
  const [season, setSeason] = useState<Season | null>(null);
  const [kommune, setKommune] = useState("");
  // A shared link naming a company we do not know: said once, instead of silently showing another company.
  const [badSlug, setBadSlug] = useState<string | null>(null);
  // The companies that link most likely meant, as on the 404 ("radius" for Radius Elnet, "trefor" for both TREFORs).
  const guesses = useMemo(() => (badSlug ? guessCompanies(badSlug, data.companies) : []), [badSlug]);
  // False until the visitor (or their link) names a company: until then the panel shows a preset, not "their" company,
  // and says so under the picker (about 7 in 10 metering points belong to another company than the preset).
  const [picked, setPicked] = useState(false);
  const largest = useMemo(defaultIsLargest, []);
  const helper = useRef<HTMLDetailsElement>(null);
  const panel = useRef<HTMLElement>(null);
  // The last state hash we read or wrote, put back when a foreign hash (#indhold) replaces it.
  const ownHash = useRef<string | null>(null);
  // Kommuner by name (the data comes in kommune-code order, which no reader can scan in a phone's picker wheel).
  const kommuner = useMemo(() => [...data.kommuner.list].sort((a, b) => a.name.localeCompare(b.name, "da")), []);
  // The selected hour, shared by the chart's readout and the note list; back to 18 whenever the company or row changes.
  const [hourState, setHourState] = useState<{ key: string; hour: number }>({ key: "", hour: 18 });
  // "Flyt forbruget" inputs live here, not in the calculator, so the share row can hand them over with the company.
  const [move, setMove] = useState<MoveInputs>(DEFAULT_MOVE);
  // Set by the link on load: "flyt" (vis=flyt from a company page), "calc" (a shared calculation) or "kommune" (vis=kommune
  // from the ranking); see the effect below.
  const [reveal, setReveal] = useState<"flyt" | "calc" | "kommune" | null>(null);

  // The visitor's Danish date (the snapshot date until mounted): "gælder nu" and "de næste N uger" are decided on it.
  const { date, today } = useToday(data.asOf);

  // Bumped each time the link is applied; the explorer is shown again only once that render is on screen (below).
  const [hashApplied, setHashApplied] = useState(0);

  // The link (#selskab=…&saeson=…) on load and on every hash change (back/forward, an edited URL, an in-page link).
  useEffect(() => {
    const apply = () => {
      applyLink();
      setHashApplied((n) => n + 1);
    };
    const applyLink = () => {
      const h = readHash();
      if (!h.ours) {
        if (ownHash.current) history.replaceState(null, "", ownHash.current);
        return;
      }
      const c = data.companies.find((x) => x.slug === h.slug);
      if (c) {
        setCompany(c);
        setPicked(true);
      } else if (!h.slug) {
        // A link that names no company (`#saeson=…` or `#flyt=…` from the preset, or Back to such an entry after a choice)
        // shows the preset, called a preset, not the company of an earlier entry under an address that no longer names it.
        setCompany(byNumber.get(DEFAULT_COMPANY) ?? data.companies[0]);
        setPicked(false);
      }
      setBadSlug(h.slug && !c ? h.slug : null);
      if (h.slug && !c) history.replaceState(null, "", window.location.pathname + window.location.search);
      else ownHash.current = window.location.hash;
      setSeason(h.season ?? null);
      // A link without calculator inputs (Back to an earlier company, an edited URL) keeps what the visitor typed.
      if (h.move) setMove(h.move);
      // "Beregn besparelsen" on a company page links here with vis=flyt: bring the calculator into view.
      if (h.show === "flyt") setReveal("flyt");
      // The ranking's visitor who does not know their company: open the kommune helper on the preset, still called a preset.
      // A kommune page names its kommune (funnel 2026-11-27 (a)); an unknown name leaves the select as it was.
      else if (h.show === "kommune" && !h.slug) {
        const k = h.kommune ? kommuneBySlug(h.kommune, data.kommuner.list) : undefined;
        if (k) setKommune(k.code);
        setReveal("kommune");
      }
      // A "Del linket" link that carries a calculation (&flyt=…) was sent for that saving, which opened 1.94 screens down
      // on a phone (1.42 at 768, 1.05 at 1440): open on it. Only on load, so Back to such an entry never jumps, and not
      // under the unknown-link notice, which the visitor must read first.
      else if (first && h.move && (!h.slug || c)) setReveal("calc");
      first = false;
    };
    let first = true;
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [byNumber]);

  // The inline script in app/page.tsx hides the explorer while a shared link waits for the bundle. It used to be shown
  // again inside apply(), before the render that puts the linked company on screen, so a friend's link could paint the
  // preset's prices (Radius Elnet, 4,01 kr./kWh) for a frame before their own. A layout effect runs after that render
  // is in the DOM and before the browser paints it.
  useLayoutEffect(() => {
    if (!hashApplied) return;
    document.documentElement.removeAttribute("data-hash-pending");
    document.documentElement.removeAttribute("data-hash-slow");
  }, [hashApplied]);

  // Scroll the calculator into view once the hash's company and inputs are on screen (an effect runs after that render,
  // so the company's own notices above it are already laid out). A shared calculation scrolls only when its saving
  // is below the first screen; focus goes to the calculator's heading, as for vis=flyt.
  useEffect(() => {
    if (!reveal) return;
    setReveal(null);
    if (reveal === "kommune") {
      // As a typed town does (openHelper): the helper line at the top, its address-finder caveat in view, focus on the select.
      if (helper.current) helper.current.open = true;
      helper.current?.scrollIntoView({ block: "start" });
      document.getElementById("kommune")?.focus({ preventScroll: true });
      return;
    }
    const t = document.getElementById("flyt");
    const saving = document.querySelector('[data-testid="move-saving"]');
    if (!t) return;
    if (reveal === "calc" && saving && saving.getBoundingClientRect().bottom <= window.innerHeight) return;
    t.scrollIntoView({ block: "start" });
    t.focus({ preventScroll: true });
  }, [reveal]);

  // The site's links (header, footer, "Sådan regner vi") carry the company once the visitor or their link named one;
  // the preset is never carried, so another page never names it as the visitor's own.
  useEffect(() => {
    setCarried(picked && !badSlug ? { slug: company.slug, hash: linkHash(company, season) } : null);
  }, [picked, badSlug, company, season]);

  const choose = (c: Company, s: Season | null = season) => {
    const hash = linkHash(c, s);
    // A new company is a step Back can undo; a season flip on the same company replaces the entry.
    if (c.number !== company.number) history.pushState(null, "", hash);
    else history.replaceState(null, "", hash);
    ownHash.current = hash;
    setCompany(c);
    setSeason(s);
    setBadSlug(null);
    setPicked(true);
  };

  // The season toggle. On a chosen company it is part of the choice. On the preset it chooses a season, not the company:
  // it went through choose(), so one tap on "Sommer" dropped the "Forvalgt" note, wrote `#selskab=<preset>` (a reload
  // then read the preset as the visitor's own), and "Del linket" and the site's links handed the preset over as a
  // choice. The address names the season only (`#saeson=…`, as "Del linket" does for the preset); the unknown-link
  // notice, when shown over the preset, stays, because the visitor has still not named a company.
  const flipSeason = (s: Season) => {
    if (picked) return choose(company, s);
    const hash = `#saeson=${s}`;
    history.replaceState(null, "", hash);
    ownHash.current = hash;
    setSeason(s);
  };

  // Opens the "Ved du ikke" helper (on a kommune, when one was named) and scrolls to its own line, so the
  // address-finder caveat stays in view above the list; focus on the kommune select.
  const openHelper = (code?: string) => {
    if (code !== undefined) setKommune(code);
    if (helper.current) helper.current.open = true;
    requestAnimationFrame(() => {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      helper.current?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
      document.getElementById("kommune")?.focus({ preventScroll: true });
    });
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
  const nextChange = shown ? nextPeakChange(shown.row, nextRow) : null;
  const rank = rankLine(board, company, shown?.row);
  const kom = data.kommuner.list.find((k) => k.code === kommune);
  const komTotal = kom ? kom.companies.reduce((a, b) => a + b.mps, 0) : 0;
  // The helper's candidates with the whole price kl. 18–19 each would show once chosen ("Vælg" keeps the season), so a
  // visitor who cannot tell which of them is theirs sees whether it matters for the answer. A row published as 0 in
  // every hour is not priced (the explorer warns about it): its "price" would be spot alone and look cheapest.
  const candidates = (kom?.companies ?? []).flatMap((x) => {
    const c = byNumber.get(x.number);
    if (!c) return [];
    const r = shownRow(c, season, date);
    const zero = !!r && hourlyPrices(r.row.prices).every((v) => v === 0);
    const price = r && !zero ? (dayProfile(r.row, data.spot.zones[c.zone], data.energinet, date)[18]?.total ?? null) : null;
    return [{ c, mps: x.mps, price, zero }];
  });
  const spread = priceSpread(candidates.map((x) => x.price));
  // Funnel 2026-11-24 (r): in half the kommuner only one company has meters, so the kommune does decide the company.
  const sole = kom ? byNumber.get(soleCompany(kom) ?? "") : undefined;
  // Funnel 2026-11-25 (e): in ten kommuner, København among them, one company has over 99 % of the meters and the others a
  // handful (Cerius 1 of 381,348), so the kommune all but decides the company too; the price gap is then not the decision.
  const main = kom ? mainCompany(kom) : null;
  const mainCo = main ? byNumber.get(main.number) : undefined;
  // Funnel 2026-11-25 (p): in 8 of the 38 shared kommuner (545,140 meters, 14.9 % of Denmark, Aarhus and Odense among
  // them), 2–4 companies hold over 99 % of the meters while 1–2 border companies with under 1 % (1–16 meters) lie
  // outside their price range and drove the headline gap. Only used when every >99 % company is priced and the minor
  // companies actually widen the range; every company and the full range stay on screen.
  const major = kom ? majorCompanies(kom) : null;
  const majorSet = major ? new Set(major.numbers) : null;
  const majorCands = majorSet ? candidates.filter((x) => majorSet.has(x.c.number)) : [];
  const majorSpread =
    major && majorCands.length === major.numbers.length && majorCands.every((x) => x.price !== null)
      ? priceSpread(majorCands.map((x) => x.price))
      : null;
  const splitByMinor =
    !!major && !!spread && !!majorSpread && (majorSpread.low !== spread.low || majorSpread.high !== spread.high);

  return (
    <div data-explorer>
      <noscript>
        <p className="mt-4 border-l-[3px] border-border pl-3 text-[0.875rem]">
          Uden JavaScript kan du ikke skifte selskab, sæson eller time her, og beregneren regner ikke om, så siden viser {company.name}. Hvert
          netselskab har sin egen side, der virker uden JavaScript: <a href="/netselskaber">se alle netselskaber</a>.
        </p>
      </noscript>

      {(() => {
        // How the shown row is named in running text ("vintertariffen", or "tariffen for sep.–dec. 2026").
        const tariffName = (() => {
          if (!shown) return "";
          const months = monthsLabel(shown.row, shownSeason);
          return months ? `tariffen for ${months}` : `${shownSeason}tariffen`;
        })();
        // Redesign v2-r2: the picker is the panel's identity row (the company name was shown twice, 90 px apart, and the
        // setup pushed the chart below the first phone screen). The heading stays for screen readers and focus.
        const headEl = (
          <>
            <CompanyPicker
              companies={data.companies}
              value={company}
              onChange={(c) => choose(c)}
              describedBy={!picked && !badSlug ? "preset-note" : undefined}
              places={kommuner}
              // A typed town opens the kommune helper on that kommune: its companies, their meter shares, the address
              // finder and the "Vælg" buttons, with their own Kilde. No company is chosen for the visitor.
              onPlace={(code) => openHelper(code)}
              // A search that matches nothing (a postcode, the company on the bill) opens the same helper.
              onHelp={() => openHelper()}
            />
            {/* First visit: the figures below belong to a preset company, not yet to the visitor's own. The unknown-link
                notice says the same in its own words, so this line steps aside for it. */}
            {!picked && !badSlug && (
              <p id="preset-note" className="mt-1 text-[0.875rem] text-muted" data-testid="preset-note">
                Forvalgt{largest ? ", fordi det har flest målere" : ""}. Har du et andet netselskab, så vælg det i feltet.
              </p>
            )}
            <details ref={helper} className="group mt-1 text-[1rem]">
              {/* Same disclosure marker as "Se alle 24 timer som tabel". */}
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-accent [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">▸</span>
                Ved du ikke, hvilket netselskab du har?
              </summary>
              {/* A hairline group inside the panel, not a card in a card. */}
              <div className="mb-2 mt-1 space-y-3 border-y border-border py-4">
                <p className="text-[0.875rem] text-muted">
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
                  className="block h-12 w-full rounded-[10px] border border-border bg-surface px-3 text-[1rem] text-foreground"
                  value={kommune}
                  onChange={(e) => setKommune(e.target.value)}
                >
                  <option value="">Vælg kommune</option>
                  {kommuner.map((k) => (
                    <option key={k.code} value={k.code}>
                      {k.name}
                    </option>
                  ))}
                </select>
                {kom && (
                  <div data-testid="kommune-result">
                    {/* One company with meters: the answer to "which company do I have?". Still a "Vælg", never a pick. */}
                    {sole && (
                      <p className="mb-2" data-testid="kommune-sole">
                        Kun <span className="font-semibold">{sole.name}</span> har forbrugsmålere i {kom.name}, så bor du i kommunen, er det dit
                        netselskab.
                      </p>
                    )}
                    {/* Over 99 %: named as the visitor's company all but surely, with the counts it rests on. Still a "Vælg". */}
                    {main && mainCo && (
                      <p className="mb-2" data-testid="kommune-main">
                        <span className="font-semibold">{mainCo.name}</span> har {main.mps.toLocaleString("da-DK")} af de{" "}
                        {main.total.toLocaleString("da-DK")} forbrugsmålere i {kom.name} (over 99&nbsp;%), så bor du i kommunen, er det næsten
                        sikkert dit netselskab.
                      </p>
                    )}
                    {/* The decision first: does the choice change the price? Figures as printed in the rows below. */}
                    {spread && (
                      <p className="mb-2" data-testid="kommune-spread">
                        {splitByMinor && major && majorSpread ? (
                          <>
                            {majorSpread.gap === 0 ? (
                              <>
                                Hos de {major.numbers.length} selskaber med over 99&nbsp;% af målerne i {kom.name} er hele prisen kl.&nbsp;18–19 den
                                samme, {fixed(majorSpread.low)}&nbsp;kr./kWh inkl. moms.
                              </>
                            ) : (
                              <>
                                Hos de {major.numbers.length} selskaber med over 99&nbsp;% af målerne i {kom.name} ligger hele prisen kl.&nbsp;18–19
                                mellem {fixed(majorSpread.low)} og {fixed(majorSpread.high)}&nbsp;kr./kWh inkl. moms, en forskel på{" "}
                                <span className="whitespace-nowrap font-semibold" data-figure="spread">
                                  {fixed(majorSpread.gap)}&nbsp;kr./kWh
                                </span>
                                .
                              </>
                            )}{" "}
                            Med {major.minorMps === 1 ? "den sidste måler" : `de sidste ${major.minorMps.toLocaleString("da-DK")} målere`} i listen er
                            spændet{" "}
                            <span className="whitespace-nowrap" data-figure="spread-all">
                              {fixed(spread.low)}–{fixed(spread.high)}&nbsp;kr./kWh
                            </span>
                            .
                          </>
                        ) : spread.gap === 0 ? (
                          candidates.every((x) => x.price !== null) ? (
                            <>
                              Hele prisen kl. 18–19 er den samme, {fixed(spread.low)}&nbsp;kr./kWh inkl. moms, hos{" "}
                              {candidates.length === 2 ? "begge" : "dem alle"}, så det ændrer ikke prisen, hvilket af dem du har.
                            </>
                          ) : (
                            // An unpriced company may be the visitor's: no conclusion, only what the priced ones share.
                            <>
                              Hele prisen kl. 18–19 er den samme, {fixed(spread.low)}&nbsp;kr./kWh inkl. moms, hos de selskaber her, der har en pris.
                            </>
                          )
                        ) : (
                          <>
                            Hele prisen kl. 18–19 ligger mellem {fixed(spread.low)} og {fixed(spread.high)}&nbsp;kr./kWh inkl. moms hos selskaberne her, en
                            forskel på{" "}
                            {/* Not bold under a named main company: the gap is to a company with a handful of meters. */}
                            <span className={`whitespace-nowrap ${mainCo ? "" : "font-semibold"}`} data-figure="spread">
                              {fixed(spread.gap)}&nbsp;kr./kWh
                            </span>
                            .
                          </>
                        )}
                      </p>
                    )}
                    <p className="mb-1 text-[0.875rem] text-muted">
                      Hele prisen kl. 18–19, inkl. moms{season ? ", i den valgte sæson" : ""}, og selskabets målere i kommunen:
                    </p>
                    <ul className="space-y-1">
                      {candidates.map(({ c, mps, price, zero }) => {
                        const share = (mps / komTotal) * 100;
                        return (
                          <li key={c.number} className="flex items-center justify-between gap-3" data-testid="kommune-company">
                            <span>
                              {c.name}{" "}
                              <span className="block text-[0.875rem] text-muted">
                                {price !== null ? (
                                  <span className="whitespace-nowrap font-semibold text-foreground" data-figure="price">
                                    {fixed(price)}&nbsp;kr./kWh
                                  </span>
                                ) : (
                                  <span>{zero ? "nettariffen står som 0, ingen pris vist" : "pris mangler"}</span>
                                )}
                                ,{" "}
                                <span data-figure="mps">{mps.toLocaleString("da-DK")}</span> {mps === 1 ? "måler" : "målere"}{" "}
                                <span className="whitespace-nowrap">({shareDa(share)} %)</span>
                              </span>
                            </span>
                            <button
                              type="button"
                              className={OUTLINE_BUTTON}
                              onClick={() => {
                                choose(c);
                                // Close the helper and bring the answer into view (focus for screen readers).
                                if (helper.current) helper.current.open = false;
                                requestAnimationFrame(() => {
                                  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                                  panel.current?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
                                  // The picker now shows the chosen company: focus lands there, visibly (the panel's
                                  // heading is screen-reader only, so a ring on it would be invisible).
                                  panel.current?.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus({ preventScroll: true });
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
                    <SourceLine
                      kinds={["pricelist", "spot", "kommuner"]}
                      note="Prisen kl. 18–19 er regnet som resten af siden, med hvert selskabs egen tarif og spotgennemsnit. Antal forbrugsmålere (E17) pr. netselskab i kommunen. Kommunenavne, og bynavne i feltet ovenfor: Danmarks Statistik (FOLK1A, BY1)."
                    />
                  </div>
                )}
              </div>
            </details>
            <h2 id="result" tabIndex={-1} className="sr-only">
              {company.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-[0.875rem] text-muted">
                {company.zone}, {company.zone === "DK1" ? "Vestdanmark" : "Østdanmark"}.{" "}
                {rank && <span data-testid="home-rank">{rank} </span>}
                {/* The chosen company opens the ranking on its row. The preset opens the plain ranking: its marked row
                    and the ways back would name the preset as the visitor's own and carry it home as a choice, and the
                    "Forvalgt" note would be gone after one round trip without the visitor ever choosing. */}
                <CarryLink to="netselskaber">Sammenlign med de andre</CarryLink>
              </p>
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
                      onClick={() => flipSeason(s)}
                      onKeyDown={(e) => {
                        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
                        e.preventDefault();
                        const other = all.find(([x]) => x !== s)![0];
                        flipSeason(other);
                        const group = e.currentTarget.parentElement;
                        requestAnimationFrame(() => group?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus());
                      }}
                      className={`min-h-11 rounded-full px-3 text-[0.875rem] ${shownSeason === s ? "bg-accent font-semibold text-accent-fg" : "text-foreground hover:bg-accent-soft"}`}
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

            {/* One notice slot, in priority order: an unknown link, no row in force, then a non-current season. */}
            {badSlug ? (
              <div className={`mt-3 ${NOTICE}`} data-testid="bad-slug" role="status">
                <p>
                  Linket nævner netselskabet «{badSlug}», som vi ikke kender. Siden viser {company.name}
                  {guesses.length > 0 ? "." : "; vælg dit netselskab ovenfor."}
                </p>
                {/* A near miss ("radius", "trefor", "791") is offered, never chosen for the visitor: equally close
                    companies are all named, and a tap is a choice like any other (it sets the link). */}
                {guesses.length > 0 && (
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2" data-testid="bad-slug-guess">
                    Mente du{" "}
                    {guesses.map((c) => (
                      <button
                        key={c.number}
                        type="button"
                        className={OUTLINE_BUTTON}
                        onClick={() => {
                          choose(c);
                          // The notice (and this button) goes; focus lands on the picker, which now names the company.
                          requestAnimationFrame(() =>
                            panel.current?.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus({ preventScroll: true }),
                          );
                        }}
                      >
                        {c.name}
                      </button>
                    ))}
                  </p>
                )}
              </div>
            ) : !inForce && company.rows.length > 0 ? (
              <p className={`mt-3 ${NOTICE}`} data-testid="no-current" role="status">
                Prislisten hentet {dateDa(data.asOf)} har ingen C-tarif for {company.name}, der gælder {dateDa(date)}. Tjek selskabets eget prisblad.
              </p>
            ) : (
              shown &&
              profile &&
              shown.status !== "current" && (
                <p className={`mt-3 ${NOTICE}`} data-testid="season-note">
                  {shown.status === "upcoming" ? "Kommende" : "Udløbet"}: {tariffName}, {periodDa(shown.row.validFrom, shown.row.validTo)}. Spotprisen er
                  det seneste gennemsnit, så tallene viser forskellen i nettarif, ikke en egentlig pris for perioden.
                </p>
              )
            )}
          </>
        );
        if (!shown || !profile)
          return (
            <section ref={panel} aria-labelledby="result" className={`mt-5 scroll-mt-4 ${PANEL}`}>
              {headEl}
              <p className="mt-4 text-[1rem]">Der findes ingen offentliggjort C-tarif for {company.name} i prislisten.</p>
            </section>
          );
        // Non-zero extra charges in the price list (rebate, regional or transport tariff): named in "Om tallene" so T1/T2
        // above the fold never move, and linked straight to #andre-takster on the company page. Zero-only extras stay silent.
        const chargedExtras = company.extras.filter(extraCharges);
        const tariffNote = (
          <>
            <p data-testid="validity">
              <span className="font-semibold">Tarif:</span> «{shown.row.note ?? shown.row.code}» ({shown.row.code}), {/* Before mount the visitor's date is unknown (static HTML, no JS): the snapshot date is named, never "nu". */}
              {today === null && shown.status === "current" ? `gælder pr. ${dateDa(data.asOf)}` : STATUS_TEXT[shown.status]}, gyldig {periodDa(shown.row.validFrom, shown.row.validTo)}.
              {nextRow && <> Næste offentliggjorte tarif gælder fra {dateDa(nextRow.validFrom)}.{nextChange && <> {nextChange}</>}</>}{" "}
              <Link href={`/netselskab/${company.slug}`}>Alle perioder for {company.name}</Link>.{" "}
              <CarryLink to="metode">Sådan regner vi</CarryLink>
            </p>
            {chargedExtras.length > 0 && (
              <p data-testid="extras-note">
                <span className="font-semibold">Andre takster:</span> Prislisten har også{" "}
                {chargedExtras.map((e, i) => (
                  <span key={e.code + e.validFrom}>
                    {i > 0 ? (i === chargedExtras.length - 1 ? " og " : ", ") : ""}«{e.note ?? e.code}»
                  </span>
                ))}{" "}
                for selskabet. {chargedExtras.length > 1 ? "De er" : "Den er"} ikke lagt til her; se{" "}
                <Link href={`/netselskab/${company.slug}#andre-takster`} prefetch={false}>
                  alle takster for {company.name}
                </Link>
                .
              </p>
            )}
            <CheckLine company={company} row={shown.row} />
            {inForce && isStale(data.asOf, today) && (
              <p data-testid="data-age">
                Prislisten er {daysBetween(data.asOf, today as string)} dage gammel (hentet {dateDa(data.asOf)}). Nyere tariffer er ikke med.
              </p>
            )}
          </>
        );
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
        // While the preset note says "flest målere", the panel's Kilde names the metering-point data it is read from.
        const presetSourced = !picked && !badSlug && largest;
        const source = (
          <SourceLine
            kinds={presetSourced ? ["pricelist", "spot", "kommuner"] : ["pricelist", "spot"]}
            note={`${CHART_NOTE} ${MOVE_SOURCE_NOTE}${presetSourced ? " Forvalget er netselskabet med flest forbrugsmålere (E17) i alt." : ""}`}
          />
        );

        // T2 in the first screens: the per-run saving "Flyt forbruget" shows big sat 2.25 viewports down on a 360 × 740
        // phone (2.02 at 375 × 812, 1.13 at 1440), past the readout. One line under the answer states it for the first
        // preset as the calculator opens (Elbil, 18 kWh, from kl. 18), with the same helper, and names those inputs
        // (src/components/AnswerSaving.tsx, shared with the company page).
        const savingLine = (
          <AnswerSaving
            profile={profile}
            link={
              // A plain anchor without JavaScript; with it, no hash is written (the hash is the page's state link).
              <a
                href="#flyt"
                className="inline-flex min-h-11 items-center"
                onClick={(e) => {
                  const t = document.getElementById("flyt");
                  if (!t) return;
                  e.preventDefault();
                  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  t.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
                  t.focus({ preventScroll: true });
                }}
              >
                Regn med dine egne tal
              </a>
            }
          />
        );

        // The share row hands over the company the visitor or their link named (never the preset, as for the site's own
        // links), a chosen season, and the calculator inputs once they are not the preset's.
        const named = picked && !badSlug;
        const hashToShare = shareHash(named ? company.slug : null, season, move);
        const shareWhat = [season ? tariffName : null, moveWhat(move)].filter((x): x is string => x !== null);
        // The message names the figures above (same row), never the preset's: without a named company there is none.
        const shareMsg = named ? shareText(company.name, profile, season ? tariffName : null) : null;
        const shareEl = <ShareLink key={hashToShare} hash={hashToShare} company={named ? company.name : null} what={shareWhat} text={shareMsg} />;

        // Reader order (redesign v2-r1, variant A): the finding and the two figures, the chart and its readout, the
        // calculator, then the notes and one Kilde. From 1024 px three columns (the two-column idea adopted from variant
        // B): row 1 holds the picker, the answer and the plot; row 2 the readout, the calculator and the notes side by
        // side in DOM order (v2-r2: the calculator sat left of the readout while focus went readout first), their hairlines
        // level; row 3 the Kilde. The chart's root dissolves into this grid (`lg:contents`), so phones keep the block
        // order and no element is rendered twice.
        return (
          <section
            ref={panel}
            aria-labelledby="result"
            className={`mt-5 scroll-mt-4 ${PANEL} lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-x-8`}
          >
            <div className="lg:col-start-1 lg:row-start-1">
              {headEl}
              <div className="mt-5">
                <AnswerFigures profile={profile} finding />
                {savingLine}
              </div>
            </div>
            {chart(true, true, {
              root: "lg:contents",
              plot: "lg:col-span-2 lg:col-start-2 lg:row-start-1",
              readout: "lg:col-start-1 lg:row-start-2 lg:max-w-none",
            })}
            <MoveBlock
              company={company}
              profile={profile}
              tariffName={tariffName}
              date={date}
              row={shown.row}
              status={shown.status}
              embedded
              className="mt-8 border-t border-border pt-6 lg:col-start-2 lg:row-start-2 lg:pt-4"
              inputs={move}
              onInputs={setMove}
            />
            <div className="mt-8 border-t border-border pt-6 lg:col-start-3 lg:row-start-2 lg:pt-4">
              <h3 className="text-[1.25rem] font-semibold leading-snug">Om tallene</h3>
              {notesEl("mt-2")}
            </div>
            <div className="lg:col-span-3 lg:row-start-3">
              {shareEl}
              {source}
            </div>
          </section>
        );
      })()}
    </div>
  );
}
