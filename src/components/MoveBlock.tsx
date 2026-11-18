"use client";

import { useState } from "react";
import { SourceLine } from "@/components/SourceLine";
import { PRESETS, WEEKS_PER_SEASON } from "@/lib/constants";
import { moveSaving, type Components } from "@/lib/cost";
import { dateDa, fixed, hh, kr, wholeKr } from "@/lib/format";
import type { Company, PriceRow } from "@/lib/types";

type SeasonProfile = { row: PriceRow; profile: Components[] } | null;
const FROM = 18;

function parseNum(s: string): number | null {
  const v = Number(s.replace(",", "."));
  return Number.isFinite(v) && v > 0 && v < 1000 ? v : null;
}

/** "Flyt forbruget": cost of a load started at 18:00 versus the cheapest start hour, per run and per year. */
export function MoveBlock({ company, profile, seasonLabel, winter, summer }: { company: Company; profile: Components[]; seasonLabel: string; winter: SeasonProfile; summer: SeasonProfile }) {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const [kwhText, setKwhText] = useState(String(PRESETS[0].kwh).replace(".", ","));
  const [weekText, setWeekText] = useState(String(PRESETS[0].perWeek));
  const kwh = preset.editableKwh ? parseNum(kwhText) : preset.kwh;
  const perWeek = parseNum(weekText);
  const totals = profile.map((p) => p.total);
  const move = kwh !== null ? moveSaving(totals, kwh, preset.hours, FROM) : null;
  const sw = winter && kwh !== null ? moveSaving(winter.profile.map((p) => p.total), kwh, preset.hours, FROM) : null;
  const ss = summer && kwh !== null ? moveSaving(summer.profile.map((p) => p.total), kwh, preset.hours, FROM) : null;
  const yearly = sw && ss && perWeek !== null ? (sw.saving + ss.saving) * perWeek * WEEKS_PER_SEASON : null;
  const half = !yearly && move && perWeek !== null ? move.saving * perWeek * WEEKS_PER_SEASON : null;
  const end = (s: number) => hh(s + preset.hours);

  return (
    <section aria-labelledby="flyt" className="mt-8 rounded-[10px] border border-border bg-surface p-4 sm:p-6">
      <h2 id="flyt" className="text-[20px] font-semibold">Flyt forbruget væk fra kl. 18</h2>
      <p className="mt-1 text-[14px] text-muted">Hvad koster det samme forbrug kl. 18 og i den billigste time hos {company.name}, med {seasonLabel}tariffen ovenfor?</p>
      <fieldset className="mt-4">
        <legend className="text-[16px] font-semibold">Hvad vil du flytte?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <label key={p.id} className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[16px] ${p.id === presetId ? "border-accent bg-accent text-accent-fg" : "border-border"}`}>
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
            onChange={(e) => setKwhText(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="perweek" className="block text-[14px] font-semibold">Gange om ugen</label>
          <input id="perweek" inputMode="decimal" className="mt-1 block h-12 w-full rounded-[10px] border border-border bg-surface px-3 text-[16px] text-foreground" value={weekText} onChange={(e) => setWeekText(e.target.value)} />
        </div>
      </div>

      {move && kwh !== null ? (
        <div className="mt-4" data-testid="move-result">
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-[10px] bg-background p-3">
              <dt className="text-[14px] text-muted">Start kl. {hh(FROM)} ({hh(FROM)}–{end(FROM)})</dt>
              <dd className="text-[28px] font-semibold leading-tight">{kr(move.fromCost)}</dd>
            </div>
            <div className="rounded-[10px] bg-background p-3">
              <dt className="text-[14px] text-muted">Billigst: start kl. {hh(move.to)} ({hh(move.to)}–{end(move.to)})</dt>
              <dd className="text-[28px] font-semibold leading-tight">{kr(move.toCost)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-[16px]">
            Du sparer <strong>{kr(move.saving)}</strong> pr. gang.{" "}
            {yearly !== null && (
              <>
                Ved {fixed(perWeek, perWeek && perWeek % 1 ? 1 : 0)} gange om ugen er det ca. <strong>{wholeKr(yearly)} om året</strong>, regnet med {WEEKS_PER_SEASON} uger på
                vintertariffen fra {dateDa(winter!.row.validFrom)} og {WEEKS_PER_SEASON} uger på sommertariffen fra {dateDa(summer!.row.validFrom)}.
              </>
            )}
            {half !== null && (
              <>
                Ved {fixed(perWeek, 0)} gange om ugen er det ca. <strong>{wholeKr(half)} over et halvt år</strong> ({WEEKS_PER_SEASON} uger). Der er kun én sæsontarif at regne med.
              </>
            )}
          </p>
          <p className="mt-2 text-[12px] text-muted">
            {preset.kwhSource}{" "}
            {preset.kwhUrl && (
              <a href={preset.kwhUrl} target="_blank" rel="noopener noreferrer">Kilde</a>
            )}{" "}
            {preset.assumption} Priserne er inkl. moms og bygger på spotgennemsnittet ovenfor; den faktiske spotpris varierer fra dag til dag. Elselskabets tillæg og abonnementer er ikke med.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-[16px] text-warn" role="status">Skriv et antal kWh større end 0.</p>
      )}
      <SourceLine kinds={["pricelist", "spot"]} />
    </section>
  );
}
