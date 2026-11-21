"use client";

import { useState } from "react";
import { SourceLine } from "@/components/SourceLine";
import { PRESETS } from "@/lib/constants";
import { dayProfile, moveSaving, savingLabel, yearlySaving, YEAR_DAYS, type Components } from "@/lib/cost";
import { data } from "@/lib/data";
import { dateDa, fixed, hh, kr, parseNum, wholeKr } from "@/lib/format";
import { hourlyPrices } from "@/lib/tariff-core.mjs";
import type { Company } from "@/lib/types";

const FROM = 18;

/** The calculator's caveats; in the embedded form the result panel's Kilde line carries them. */
export const MOVE_SOURCE_NOTE =
  "Priserne er inkl. moms med spotgennemsnittet ovenfor; den faktiske spotpris skifter fra dag til dag. Elselskabets tillæg og abonnementer er ikke med.";

const RANGE_HINT = "et tal over 0 og under 1.000"; // the range parseNum accepts

/** "Flyt forbruget": cost of a load started at 18:00 versus the cheapest start hour, per run and over the next 52 weeks. */
/** `tariffName`: how the shown row is named in running text ("vintertariffen", or "tariffen for sep.–dec. 2026"). */
export function MoveBlock({
  company,
  profile,
  tariffName,
  date,
  embedded = false,
  className = "",
}: {
  company: Company;
  profile: Components[];
  tariffName: string;
  date: string;
  /** Inside the result panel: an h3, no panel of its own, and the panel's Kilde line carries MOVE_SOURCE_NOTE. */
  embedded?: boolean;
  className?: string;
}) {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const [kwhText, setKwhText] = useState(String(PRESETS[0].kwh).replace(".", ","));
  const [weekText, setWeekText] = useState(String(PRESETS[0].perWeek));
  const kwh = preset.editableKwh ? parseNum(kwhText) : preset.kwh;
  const perWeek = parseNum(weekText);
  const move = kwh !== null ? moveSaving(profile.map((p) => p.total), kwh, preset.hours, FROM) : null;
  const year =
    kwh !== null && perWeek !== null ? yearlySaving(company, data.spot.zones[company.zone], data.energinet, date, kwh, preset.hours, perWeek, FROM) : null;
  const end = (s: number) => hh(s + preset.hours);
  const times = perWeek !== null ? fixed(perWeek, perWeek % 1 ? 1 : 0) : "";
  // A flat (or zero) nettarif earns nothing by moving: say so, or the spot-driven saving reads as a tariff saving.
  const flatGrid = profile.every((p) => p.grid !== null && p.grid === profile[0].grid);
  // The period saving uses each day's own tariff, so it is not "per run × runs" once another tariff takes over inside
  // the covered days: name the first such day (from the published rows, nothing assumed).
  const nextRow =
    year && year.days > 0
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
      ? moveSaving(dayProfile(nextRow, data.spot.zones[company.zone], data.energinet, date).map((p) => p.total), kwh, preset.hours, FROM)
      : null;

  const H = embedded ? "h3" : "h2";
  const body = (
    <>
      <H id="flyt" className="text-[20px] font-semibold">Flyt forbruget væk fra kl. 18</H>
      <p className="mt-1 text-[14px] text-muted">
        Det samme forbrug startet kl. 18 eller på døgnets billigste starttid, regnet med {tariffName} ovenfor.
      </p>
      <fieldset className="mt-3">
        <legend className="text-[16px] font-semibold">Hvad vil du flytte?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 @lg:grid-cols-4">
          {PRESETS.map((p) => (
            <label
              key={p.id}
              className={`flex min-h-11 cursor-pointer items-center justify-center rounded-full border px-3 text-center text-[16px] has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${p.id === presetId ? "border-accent bg-accent font-semibold text-accent-fg" : "border-border"}`}
            >
              <input
                type="radio"
                name="preset"
                value={p.id}
                checked={p.id === presetId}
                onChange={() => {
                  setPresetId(p.id);
                  setKwhText(String(p.kwh).replace(".", ","));
                  setWeekText(String(p.perWeek));
                }}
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
        <p className="text-[16px] leading-tight" data-testid="move-saving">
          Du sparer <span className="text-[28px] font-semibold">{move ? kr(move.saving) : "–"}</span> pr. gang
        </p>
        {/* The two costs explain the per-run figure: one line, breaking only between the two costs on a phone. */}
        <p className="mt-2 min-h-12 text-[16px] @lg:min-h-6" data-testid="move-costs">
          {move ? (
            <>
              <span className="whitespace-nowrap">
                Kl. {hh(FROM)}–{end(FROM)}: {kr(move.fromCost)}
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
          <p className="mt-2 text-[14px] text-muted" data-testid="flat-grid-note">
            Den viste nettarif er den samme i alle døgnets timer, så besparelsen pr. gang kommer fra spotgennemsnittet.
          </p>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 @lg:grid-cols-[12rem_12rem]">
        <div>
          <label htmlFor="kwh" className="block text-[14px] font-semibold">kWh pr. gang</label>
          <input
            id="kwh"
            inputMode="decimal"
            className="mt-1 block h-12 w-full rounded-[10px] border border-border bg-surface px-3 text-[16px] text-foreground disabled:bg-background disabled:text-muted"
            value={preset.editableKwh ? kwhText : String(preset.kwh).replace(".", ",")}
            disabled={!preset.editableKwh}
            aria-invalid={kwh === null}
            aria-describedby={kwh === null ? "kwh-error" : undefined}
            onChange={(e) => setKwhText(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="perweek" className="block text-[14px] font-semibold">Gange om ugen</label>
          <input
            id="perweek"
            inputMode="decimal"
            className="mt-1 block h-12 w-full rounded-[10px] border border-border bg-surface px-3 text-[16px] text-foreground"
            value={weekText}
            aria-invalid={perWeek === null}
            aria-describedby={perWeek === null ? "perweek-error" : undefined}
            onChange={(e) => setWeekText(e.target.value)}
          />
        </div>
      </div>
      {/* Errors sit next to the inputs they are about. */}
      {kwh === null && (
        <p id="kwh-error" className="mt-2 text-[16px] text-warn" role="status">Skriv antal kWh pr. gang som {RANGE_HINT}.</p>
      )}
      {perWeek === null && (
        <p id="perweek-error" className="mt-2 text-[16px] text-warn" role="status">
          Skriv antal gange om ugen som {RANGE_HINT} for at se besparelsen over flere uger.
        </p>
      )}

      {/* The preset's assumptions sit under the inputs they describe, at reading size. */}
      <p className="mt-2 text-[14px] text-muted" data-testid="move-assumptions">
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
          <p className="text-[20px] font-semibold leading-snug" data-testid="year">
            ca. {wholeKr(year.total)} {savingLabel(year)}
          </p>
          <p className="mt-1 max-w-[30rem] text-[14px] text-muted" data-testid="year-note">
            {nextChange && (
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
            Vi regner med {times} gange om ugen, fordelt jævnt over ugens dage, og den nettarif, der er offentliggjort for hver dag. Dage
            uden offentliggjort tarif tæller ikke med
            {year.contiguous && year.days < YEAR_DAYS && year.lastDate ? ` (tarifferne er offentliggjort til og med ${dateDa(year.lastDate)})` : ""}.
          </p>
        </div>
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
