"use client";

import { SourceLine } from "@/components/SourceLine";
import { CHARGER_KW, PRESETS } from "@/lib/constants";
import { dayProfile, MAX_PER_WEEK, zeroGrid, moveSaving, rowSavingLabel, savingLabel, wholeParts, yearlySaving, YEAR_DAYS, type Components, type SavingPart } from "@/lib/cost";
import { data } from "@/lib/data";
import { dateDa, fixed, hh, kr, parseNum, rangeDa, wholeKr } from "@/lib/format";
import { hourlyPrices } from "@/lib/tariff-core.mjs";
import type { Company, PriceRow } from "@/lib/types";
import { DEFAULT_FROM, MAX_KWH, presetInputs, runHours, runMove, startHour, type MoveInputs } from "@/lib/moveLink";
import { NOTICE } from "@/lib/ui";

/** The calculator's caveats; in the embedded form the result panel's Kilde line carries them. */
export const MOVE_SOURCE_NOTE =
  "Priserne er inkl. moms med spotgennemsnittet ovenfor; den faktiske spotpris skifter fra dag til dag. Elselskabets tillæg og abonnementer er ikke med.";

/** Where a part's days fall: its one or two unbroken runs by date, else the count between its first and last day. */
function partDays(p: SavingPart): string {
  const n = p.days === 1 ? "1\u00a0dag" : `${p.days}\u00a0dage`; // a number never parts from its unit
  if (p.stretches.length <= 2) return `${p.stretches.map(([a, b]) => rangeDa(a, b)).join(" og ")} (${n})`;
  return `${n} mellem ${dateDa(p.firstDate)} og ${dateDa(p.lastDate)}`;
}

/** The days left out because their row is published as 0: "Dagene 25. november til og med 31. december 2026 (37 dage)". */
function zeroDaysText(z: { days: number; firstDate: string; lastDate: string }): string {
  if (z.days === 1) return `Dagen ${dateDa(z.firstDate)}`;
  const span = (Date.parse(`${z.lastDate}T00:00:00Z`) - Date.parse(`${z.firstDate}T00:00:00Z`)) / 86_400_000 + 1;
  // Not one unbroken run (a 0 row, then a priced one, then 0 again): name the count, not a range that has priced days in it.
  if (span !== z.days) return `${z.days} dage mellem ${dateDa(z.firstDate)} og ${dateDa(z.lastDate)}`;
  return `Dagene ${rangeDa(z.firstDate, z.lastDate)} (${z.days} dage)`;
}

const RANGE_HINT ="et tal over 0 og under 1.000"; // the range parseNum accepts
const INPUT =
  "mt-1 block h-12 w-full rounded-[10px] border border-border bg-surface px-3 text-[1rem] text-foreground aria-[invalid=true]:border-2 aria-[invalid=true]:border-warn";

/** "Flyt forbruget": cost of a load started at the visitor's hour (kl. 18 unless set) versus the cheapest start hour, per run and over the next 52 weeks. */
/** `tariffName`: how the shown row is named in running text ("vintertariffen", or "tariffen for sep.–dec. 2026"). */
export function MoveBlock({
  company,
  profile,
  tariffName,
  date,
  row = null,
  status = "current",
  embedded = false,
  className = "",
  inputs,
  onInputs,
}: {
  company: Company;
  profile: Components[];
  tariffName: string;
  date: string;
  /** The row the profile is built from. When it is not the one in force, the period figure counts only its days. */
  row?: PriceRow | null;
  status?: "current" | "upcoming" | "expired";
  /** Inside the result panel: an h3, no panel of its own, and the panel's Kilde line carries MOVE_SOURCE_NOTE. */
  embedded?: boolean;
  className?: string;
  /** The typed inputs, held by the page so that "Del linket" can hand them over (src/lib/moveLink.ts). */
  inputs: MoveInputs;
  onInputs: (m: MoveInputs) => void;
}) {
  const { preset: presetId, kwh: kwhText, perWeek: weekText } = inputs;
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const setKwhText = (kwh: string) => onInputs({ ...inputs, kwh });
  const setWeekText = (perWeek: string) => onInputs({ ...inputs, perWeek });
  // The hour the visitor usually starts: kl. 18 until they say otherwise. It survives a change of preset.
  const from = startHour(inputs);
  const setFrom = (h: number) => onInputs({ ...inputs, from: h });
  const typedKwh = preset.editableKwh ? parseNum(kwhText) : preset.kwh;
  // A charge that needs every hour of the day (a month's kWh typed as one charge, say) has no cheaper start: it is an
  // input error, not a saving computed from hours counted twice.
  const tooLong = preset.editableKwh && typedKwh !== null && typedKwh > MAX_KWH;
  const kwh = tooLong ? null : typedKwh;
  const typedWeek = parseNum(weekText);
  // Each counted run moves one start away from the chosen hour, and a day has that hour once: more than 7 a week is an input error,
  // not a period figure multiplied past what the week holds.
  const tooOften = typedWeek !== null && typedWeek > MAX_PER_WEEK;
  const perWeek = tooOften ? null : typedWeek;
  // A bigger charge takes longer on the same charger: the load is spread over the hours it really needs.
  const hours = runHours(preset, kwh);
  const edited = (preset.editableKwh && kwh !== preset.kwh) || perWeek !== preset.perWeek || from !== DEFAULT_FROM;
  // A non-current row (the other season) earns only on its own days, so per run and period come from the same tariff.
  const only = status === "current" ? null : row;
  // The same helper as the saving line under the answer (Explorer), so the two figures are one computation.
  const move = runMove(profile.map((p) => p.total), inputs)?.move ?? null;
  // Already the cheapest start (or tied with it): there is nothing to move, and the cost line says so instead of
  // naming a "billigste start" at another hour that costs the same.
  const already = move !== null && move.saving < 0.005;
  const year =
    kwh !== null && perWeek !== null ? yearlySaving(company, data.spot.zones[company.zone], data.energinet, date, kwh, hours, perWeek, from, only) : null;
  const end = (s: number) => hh(s + hours);
  const times = perWeek !== null ? fixed(perWeek, perWeek % 1 ? 1 : 0) : "";
  // A flat (or zero) nettarif earns nothing by moving: say so, or the spot-driven saving reads as a tariff saving.
  const flatGrid = profile.every((p) => p.grid !== null && p.grid === profile[0].grid);
  // The period saving uses each day's own tariff, so it is not "per run × runs" once another tariff takes over inside
  // the covered days: name the first such day (from the published rows, nothing assumed).
  const nextRow =
    year && year.days > 0 && !only
      ? (company.rows.find(
          (r) =>
            r.validFrom > date &&
            (year.lastDate === null || r.validFrom <= year.lastDate) &&
            hourlyPrices(r.prices).some((v, h) => v !== profile[h].grid),
        ) ?? null)
      : null;
  const nextChange = nextRow?.validFrom ?? null;
  // The per-run saving under that next tariff, computed exactly as the period sum does (cost.ts yearlySaving), so the
  // reader sees which way the period figure moves.
  const nextMove =
    nextRow && kwh !== null
      ? moveSaving(dayProfile(nextRow, data.spot.zones[company.zone], data.energinet, date).map((p) => p.total), kwh, hours, from)
      : null;
  // A flat-to-flat change can move every hour alike and leave the per-run saving where it was: then the period figure
  // is per run times runs, and the note would contradict itself.
  const nextDiffers = !!nextRow && (!nextMove || !move || kr(nextMove.saving) !== kr(move.saving));
  // Across more than one per-run saving the period figure cannot be checked from the figures on screen: one line per
  // saving (its days and kr. per run) whose whole kroner add up to the figure. Not for one row's days (`only`), which
  // is one saving times its runs.
  const parts = year && !only && year.parts.length > 1 ? year.parts : null;
  const partKr = parts ? wholeParts(parts) : [];

  const H = embedded ? "h3" : "h2";
  const body = (
    <>
      <H id="flyt" tabIndex={-1} className="scroll-mt-4 text-[1.25rem] font-semibold leading-snug">Flyt forbruget væk fra kl. {hh(from)}</H>
      <p className="mt-1 text-[0.875rem] text-muted">
        Hvad koster samme forbrug kl. {hh(from)} og på døgnets billigste starttid? Regnet med {tariffName} hos {company.name} ovenfor.
      </p>
      <fieldset className="mt-3">
        {/* The heading and its question already say what the chips are for; the legend names the group for screen readers. */}
        <legend className="sr-only">Hvad vil du flytte?</legend>
        <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
          {PRESETS.map((p) => (
            <label
              key={p.id}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-full border px-3 text-center text-[1rem] has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${p.id === presetId ? "border-accent bg-accent font-semibold text-accent-fg" : "border-border hover:bg-accent-soft"}`}
            >
              <input
                type="radio"
                name="preset"
                value={p.id}
                checked={p.id === presetId}
                onChange={() => onInputs({ ...presetInputs(p.id), from: inputs.from })}
                className="sr-only"
              />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>

      {/* The answer comes right after the choice. Its two lines keep their height while the visitor types below, so the
          input under the finger never moves. */}
      <div className="mt-3" data-testid="move-result" aria-live="polite">
        {/* Only the amount is big: the words around it are body size, so the line holds even 2.000,00 kr. on a phone and
            never wraps while the visitor types. */}
        <p className="text-[1rem] leading-tight" data-testid="move-saving">
          Du sparer <span className="text-[1.75rem] font-semibold">{move ? kr(move.saving) : "–"}</span> pr. gang
        </p>
        {/* The two costs explain the per-run figure: one line, breaking only between the two costs on a phone. */}
        <p className="mt-2 min-h-12 text-[1rem] @lg:min-h-6" data-testid="move-costs">
          {move && already ? (
            <span data-testid="move-already">
              Kl. {hh(from)}–{end(from)} er allerede døgnets billigste start: <span className="whitespace-nowrap">{kr(move.fromCost)}</span>
            </span>
          ) : move ? (
            <>
              <span className="whitespace-nowrap">
                Kl. {hh(from)}–{end(from)}: {kr(move.fromCost)}
              </span>{" "}
              <span className="whitespace-nowrap">
                Billigste start, kl. {hh(move.to)}–{end(move.to)}: {kr(move.toCost)}
              </span>
            </>
          ) : (
            "Skriv antal kWh pr. gang nedenfor."
          )}
        </p>
        {flatGrid && (
          <p className="mt-2 text-[0.875rem] text-muted" data-testid="flat-grid-note">
            {/* A row published as 0 is not a flat tariff: the nettarif's part of the saving is missing, not nothing. */}
            {zeroGrid(profile)
              ? "Prislisten viser nettariffen som 0 i alle timer, så beløbet pr. gang er kun spotgennemsnittets forskel; netselskabets del mangler."
              : "Den viste nettarif er den samme i alle døgnets timer, så besparelsen pr. gang kommer fra spotgennemsnittet."}
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 @lg:grid-cols-[12rem_12rem]">
        <div>
          <label htmlFor="kwh" className="block text-[1rem] font-semibold">kWh pr. gang</label>
          {/* Read-only, not disabled, for a fixed preset: it stays in the tab order and says why it cannot be changed. */}
          <input
            id="kwh"
            inputMode="decimal"
            className={`${INPUT} read-only:bg-background read-only:text-muted`}
            value={preset.editableKwh ? kwhText : String(preset.kwh).replace(".", ",")}
            readOnly={!preset.editableKwh}
            aria-invalid={kwh === null}
            aria-describedby={kwh === null ? "kwh-error" : preset.editableKwh ? undefined : "kwh-fixed"}
            onChange={(e) => setKwhText(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="perweek" className="block text-[1rem] font-semibold">Gange om ugen</label>
          <input
            id="perweek"
            inputMode="decimal"
            className={INPUT}
            value={weekText}
            aria-invalid={perWeek === null}
            aria-describedby={perWeek === null ? "perweek-error" : undefined}
            onChange={(e) => setWeekText(e.target.value)}
          />
        </div>
        {/* The hour the visitor really starts: the saving from kl. 21 is about a third of the one from kl. 18. A native
            select, so every hour is one tap on a phone and nothing can be mistyped. */}
        <div>
          <label htmlFor="from" className="block text-[1rem] font-semibold">Du starter normalt</label>
          <select id="from" className={INPUT} value={from} onChange={(e) => setFrom(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                kl. {hh(h)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {/* Errors sit next to the inputs they are about. */}
      {/* Errors in the one notice style (warm rule, ink text): warm text would sit next to the nettarif orange. */}
      {kwh === null && (
        <p id="kwh-error" className={`mt-2 ${NOTICE}`} role="status">
          {tooLong ? (
            <>
              Med en {CHARGER_KW} kW-lader fylder {fixed(typedKwh, typedKwh % 1 ? 1 : 0)} kWh hele døgnet, så der er ingen billigere starttid. Skriv
              kWh for én opladning, højst {MAX_KWH} kWh.
            </>
          ) : (
            <>Skriv antal kWh pr. gang som {RANGE_HINT}.</>
          )}
        </p>
      )}
      {perWeek === null && (
        <p id="perweek-error" className={`mt-2 ${NOTICE}`} role="status">
          {tooOften ? (
            <>
              Beregningen flytter én start kl. {hh(from)} om dagen, så skriv højst {MAX_PER_WEEK} gange om ugen
              {preset.editableKwh ? ". Skriv to opladninger samme dag som én med de samlede kWh" : ""}.
            </>
          ) : (
            <>Skriv antal gange om ugen som et tal over 0 og højst {MAX_PER_WEEK} for at se besparelsen over flere uger.</>
          )}
        </p>
      )}
      {!preset.editableKwh && (
        <p id="kwh-fixed" className="mt-2 text-[0.875rem] text-muted">
          Fast tal for {preset.label.toLowerCase()}. Vælg Elbil for at skrive dit eget antal kWh.
        </p>
      )}

      {/* The preset's assumptions sit under the inputs they describe, at reading size. Once the visitor has typed other
          numbers, the text says it describes the preset, and the hours the typed charge really needs are named. */}
      <p className="mt-2 text-[0.875rem] text-muted" data-testid="move-assumptions">
        {edited && kwh !== null && perWeek !== null && (
          <>
            Du regner med {fixed(kwh, kwh % 1 ? 1 : 0)} kWh {times} {perWeek === 1 ? "gang" : "gange"} om ugen
            {from !== DEFAULT_FROM ? <> med start kl. {hh(from)}</> : null}
            {preset.editableKwh && hours !== preset.hours ? <>, ladet over {hours} timer med en {CHARGER_KW} kW-lader (antagelse)</> : null}. Forvalget:{" "}
          </>
        )}
        {preset.kwhSource}{" "}
        {preset.kwhUrl && (
          <>
            Kilde:{" "}
            <a href={preset.kwhUrl} target="_blank" rel="noopener noreferrer">
              {preset.kwhSourceName}
            </a>
            .{" "}
          </>
        )}
        {preset.assumption}
      </p>

      {year && year.days > 0 && move && (
        <div className="mt-5">
          <p className="text-[1.25rem] font-semibold leading-snug" data-testid="year">
            ca. {wholeKr(year.total)} {only ? rowSavingLabel(year, tariffName) : savingLabel(year)}
          </p>
          <p className="mt-1 max-w-[30rem] text-[0.875rem] text-muted" data-testid="year-note">
            {nextChange && nextDiffers && (
              <>
                Fra {dateDa(nextChange)} gælder en anden tarif
                {nextMove ? (
                  <>
                    , hvor samme flytning sparer <span className="whitespace-nowrap font-semibold text-foreground" data-figure="next-saving">{kr(nextMove.saving)}</span> pr. gang
                  </>
                ) : null}
                , så beløbet er ikke prisen pr. gang ganget op.{" "}
              </>
            )}
            {only ? (
              <>
                Vi regner med {times} {perWeek === 1 ? "gang" : "gange"} om ugen, fordelt jævnt over ugens dage, og kun de dage, hvor{" "}
                {tariffName} gælder, så beløbet hører til samme tarif som besparelsen pr. gang.
              </>
            ) : (
              <>
                Vi regner med {times} {perWeek === 1 ? "gang" : "gange"} om ugen, fordelt jævnt over ugens dage, og den nettarif, der er
                offentliggjort for hver dag. Dage uden offentliggjort tarif tæller ikke med
                {year.contiguous && year.days < YEAR_DAYS && year.lastDate ? ` (tarifferne er offentliggjort til og med ${dateDa(year.lastDate)})` : ""}.
                {year.zero && (
                  <span data-testid="year-zero">
                    {" "}
                    {zeroDaysText(year.zero)} tæller heller ikke med: prislisten viser nettariffen som 0 i alle timer, så netselskabets del af
                    besparelsen mangler.
                  </span>
                )}
              </>
            )}
          </p>
          {parts && (
            <div className="mt-3 max-w-[30rem] text-[0.875rem]" data-testid="year-parts">
              <p id="year-parts" className="font-semibold">Beløbet, tarif for tarif</p>
              <ul aria-labelledby="year-parts" className="mt-1 space-y-1 text-muted">
                {parts.map((p, i) => (
                  <li key={p.firstDate}>
                    {partDays(p)}: <span className="whitespace-nowrap">{kr(p.perRun)}</span> pr. gang,{" "}
                    <span className="whitespace-nowrap font-semibold text-foreground" data-figure="part-total">{wholeKr(partKr[i])}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {year && year.days === 0 && year.zero && move && (
        <p className="mt-5 text-[0.875rem] text-muted" data-testid="year-zero">
          Prislisten viser nettariffen som 0 i alle timer på de offentliggjorte dage, så besparelsen lægges ikke sammen over en periode;
          netselskabets del af den mangler.
        </p>
      )}
      {year && year.days === 0 && !year.zero && only && move && (
        <p className="mt-5 text-[0.875rem] text-muted" data-testid="year-none">
          {tariffName.charAt(0).toUpperCase() + tariffName.slice(1)} er udløbet, så der er ingen kommende dage at lægge besparelsen sammen over.
          Besparelsen pr. gang ovenfor er, hvad flytningen sparede, mens den gjaldt.
        </p>
      )}
    </>
  );

  if (embedded)
    return (
      <div role="region" aria-labelledby="flyt" className={`@container ${className}`} data-testid="move">
        {body}
      </div>
    );
  return (
    <section aria-labelledby="flyt" className="@container -mx-4 mt-6 border-y border-border bg-surface px-4 py-5 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6" data-testid="move">
      {body}
      <SourceLine kinds={["pricelist", "spot"]} note={MOVE_SOURCE_NOTE} />
    </section>
  );
}
