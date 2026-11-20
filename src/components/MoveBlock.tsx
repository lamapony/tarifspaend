"use client";

import { useState } from "react";
import { SourceLine } from "@/components/SourceLine";
import { PRESETS } from "@/lib/constants";
import { moveSaving, savingLabel, yearlySaving, YEAR_DAYS, type Components } from "@/lib/cost";
import { data } from "@/lib/data";
import { dateDa, fixed, hh, kr, parseNum, wholeKr } from "@/lib/format";
import { hourlyPrices } from "@/lib/tariff-core.mjs";
import type { Company } from "@/lib/types";

const FROM = 18;

const RANGE_HINT = "et tal over 0 og under 1.000"; // the range parseNum accepts

/** "Flyt forbruget": cost of a load started at 18:00 versus the cheapest start hour, per run and over the next 52 weeks. */
export function MoveBlock({ company, profile, seasonLabel, date }: { company: Company; profile: Components[]; seasonLabel: string; date: string }) {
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
  const nextChange =
    year && year.days > 0
      ? (company.rows.find(
          (r) =>
            r.validFrom > date &&
            (year.lastDate === null || r.validFrom <= year.lastDate) &&
            hourlyPrices(r.prices).some((v, h) => v !== profile[h].grid),
        )?.validFrom ?? null)
      : null;

  return (
    <section aria-labelledby="flyt" className="-mx-4 mt-6 border-y border-border bg-surface px-4 py-5 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6">
      <h2 id="flyt" className="text-[20px] font-semibold">Flyt forbruget væk fra kl. 18</h2>
      <p className="mt-1 text-[14px] text-muted">
        Samme forbrug startet kl. 18 og på den billigste starttid hos {company.name}, med {seasonLabel}tariffen ovenfor.
      </p>
      <fieldset className="mt-4">
        <legend className="text-[16px] font-semibold">Hvad vil du flytte?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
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
      <div className="mt-4 grid grid-cols-2 gap-3">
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

      {move && kwh !== null ? (
        <div className="mt-5" data-testid="move-result">
          <p className="text-[28px] font-semibold leading-tight">
            Du sparer {kr(move.saving)} <span className="text-[16px] font-normal">pr. gang</span>
          </p>
          {perWeek === null && (
            <p id="perweek-error" className="mt-1 text-[16px] text-warn" role="status">
              Skriv antal gange om ugen som {RANGE_HINT} for at se besparelsen over flere uger.
            </p>
          )}
          {year && year.days > 0 && (
            <>
              <p className="mt-1 text-[20px] font-semibold leading-snug" data-testid="year">
                ca. {wholeKr(year.total)} {savingLabel(year)}{" "}
                <span className="whitespace-nowrap text-[16px] font-normal">ved {times} gange om ugen</span>
              </p>
              {(nextChange || (year.contiguous && year.days < YEAR_DAYS && year.lastDate)) && (
                <p className="text-[14px] text-muted" data-testid="year-note">
                  {nextChange && (
                    <>
                      Regnet med hver dags egen tarif; fra {dateDa(nextChange)} gælder en anden, så beløbet er ikke prisen pr. gang gange antal gange.{" "}
                    </>
                  )}
                  {year.contiguous && year.days < YEAR_DAYS && year.lastDate ? `Tarifferne er offentliggjort til og med ${dateDa(year.lastDate)}.` : null}
                </p>
              )}
            </>
          )}
          <p className="mt-3 text-[16px]" data-testid="move-costs">
            <span className="whitespace-nowrap">Kl. {hh(FROM)}–{end(FROM)}: {kr(move.fromCost)};</span>{" "}
            <span className="whitespace-nowrap">kl. {hh(move.to)}–{end(move.to)} (billigste start): {kr(move.toCost)}</span>
          </p>
          {flatGrid && (
            <p className="mt-1 text-[14px] text-muted" data-testid="flat-grid-note">
              Den viste nettarif er den samme i alle døgnets timer, så besparelsen pr. gang kommer fra spotgennemsnittet.
            </p>
          )}
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            {year && year.days > 0 && (
              <>
                Regnet dag for dag med den nettarif, der er offentliggjort for hver dag, og gangene fordelt jævnt over ugens dage; dage uden offentliggjort
                tarif er ikke med.{" "}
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
            {preset.assumption} Priserne er inkl. moms med spotgennemsnittet ovenfor; den faktiske spotpris skifter fra dag til dag. Elselskabets tillæg og abonnementer er
            ikke med.
          </p>
        </div>
      ) : (
        <p id="kwh-error" className="mt-4 text-[16px] text-warn" role="status">Skriv antal kWh pr. gang som {RANGE_HINT}.</p>
      )}
      <SourceLine kinds={["pricelist", "spot"]} />
    </section>
  );
}
