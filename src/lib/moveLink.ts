import { CHARGER_KW, PRESETS } from "@/lib/constants";
import { MAX_MOVE_HOURS, MAX_PER_WEEK, moveSaving, type Move } from "@/lib/cost";
import { fixed, hh, parseNum } from "@/lib/format";

/**
 * The "Flyt forbruget" inputs as the visitor typed them, and their part of the shared link
 * (`&flyt=elbil&kwh=40&gange=5`). A friend who opens "Del linket" sees the saving the sender saw, not the preset's.
 * Nothing is stored: the link is the only place the numbers go, and only when the visitor shares it.
 */
export type MoveInputs = { preset: string; kwh: string; perWeek: string; from?: number };

/**
 * The start hour the calculator moves away from when the visitor names none: kl. 18, inside the 17–21 spidslast.
 * A visitor who plugs in at 21 saves about a third of the kl. 18 figure (median over the 35 companies, 9,31 against
 * 28,40 kr. for the Elbil preset on 23 November 2026), so the hour is the visitor's to set (`from`, 0–23).
 */
export const DEFAULT_FROM = 18;

/** The start hour the inputs name, kl. 18 when none (or a value that is not a whole hour of the day). */
export function startHour(m: Pick<MoveInputs, "from">): number {
  const f = m.from;
  return f !== undefined && Number.isInteger(f) && f >= 0 && f <= 23 ? f : DEFAULT_FROM;
}

/** The biggest charge that still leaves an hour free on the stated charger (23 × 11 = 253 kWh). */
export const MAX_KWH = MAX_MOVE_HOURS * CHARGER_KW;

const da = (v: number) => String(v).replace(".", ",");

/** A preset's own numbers, as the input boxes show them. */
export function presetInputs(id: string): MoveInputs {
  const p = PRESETS.find((x) => x.id === id) ?? PRESETS[0];
  return { preset: p.id, kwh: da(p.kwh), perWeek: da(p.perWeek) };
}

export const DEFAULT_MOVE: MoveInputs = presetInputs(PRESETS[0].id);

/** The typed numbers the calculator would use, or null for the field it would reject (same rules as MoveBlock). */
export function moveValues(m: MoveInputs): { preset: (typeof PRESETS)[number]; kwh: number | null; perWeek: number | null } {
  const preset = PRESETS.find((x) => x.id === m.preset) ?? PRESETS[0];
  const k = preset.editableKwh ? parseNum(m.kwh) : preset.kwh;
  const w = parseNum(m.perWeek);
  return { preset, kwh: k !== null && k <= MAX_KWH ? k : null, perWeek: w !== null && w <= MAX_PER_WEEK ? w : null };
}

/** The hours a load takes: the preset's own, or more when a bigger charge needs them on the same charger. */
export function runHours(preset: (typeof PRESETS)[number], kwh: number | null): number {
  return preset.editableKwh && kwh !== null ? Math.max(preset.hours, Math.ceil(kwh / CHARGER_KW)) : preset.hours;
}

/**
 * The per-run saving for the given inputs on one day's hourly totals: the big figure in "Flyt forbruget" (the typed
 * inputs) and the saving line under the answer (the opening inputs) are both read from here, so on the same inputs they
 * are the same figure. Null while a field is rejected.
 */
export function runMove(totals: (number | null)[], m: MoveInputs): { preset: (typeof PRESETS)[number]; kwh: number; hours: number; from: number; move: Move } | null {
  const { preset, kwh } = moveValues(m);
  if (kwh === null) return null;
  const hours = runHours(preset, kwh);
  const from = startHour(m);
  const move = moveSaving(totals, kwh, hours, from);
  return move ? { preset, kwh, hours, from, move } : null;
}

/**
 * The hash "Del linket" hands over: the company only when the visitor or their link named one, a chosen season, and the
 * calculator inputs. The preset is never named: a friend opening `#selskab=<preset>` lost the "Forvalgt" note and read
 * the preset's prices as their own, the first-visit fault the note exists for. Without a company the link is the plain
 * home page, or `#saeson=…` / `#flyt=…` with what the visitor chose; the friend then sees the preset, called a preset.
 */
export function shareHash(slug: string | null, season: string | null, m: MoveInputs): string {
  const parts = [slug ? `selskab=${slug}` : "", season ? `saeson=${season}` : "", moveParams(m).slice(1)].filter(Boolean);
  return parts.length ? `#${parts.join("&")}` : "";
}

/**
 * The link part: empty while the inputs are the first preset's own (an ordinary link stays `#selskab=…`) or while a
 * field is invalid (a link must never hand over an error). Numbers are written with a full stop, which needs no
 * escaping in a URL.
 */
export function moveParams(m: MoveInputs): string {
  const { preset, kwh, perWeek } = moveValues(m);
  if (kwh === null || perWeek === null) return "";
  const otherKwh = preset.editableKwh && kwh !== preset.kwh;
  const otherWeek = perWeek !== preset.perWeek;
  const from = startHour(m);
  const otherFrom = from !== DEFAULT_FROM;
  if (preset.id === DEFAULT_MOVE.preset && !otherKwh && !otherWeek && !otherFrom) return "";
  return `&flyt=${preset.id}${otherKwh ? `&kwh=${kwh}` : ""}${otherWeek ? `&gange=${perWeek}` : ""}${otherFrom ? `&fra=${from}` : ""}`;
}

// A link number: digits with one optional full stop or comma. Read strictly, so "1.125" is 1,125 kWh and not the
// Danish thousands group parseNum would see in a typed "1.125".
function linkNum(s: string | null): number | null {
  if (s === null || !/^\d+([.,]\d+)?$/.test(s.trim())) return null;
  const v = Number(s.trim().replace(",", "."));
  return Number.isFinite(v) && v > 0 && v < 1000 ? v : null;
}

/**
 * The inputs a link names, or null when it names no known preset. A number the calculator would reject (kwh=9999,
 * gange=14) is left out, so that field shows the preset's own number instead of an error the visitor did not type.
 */
export function readMoveParams(p: URLSearchParams): MoveInputs | null {
  const preset = PRESETS.find((x) => x.id === p.get("flyt")?.toLowerCase());
  if (!preset) return null;
  const own = presetInputs(preset.id);
  const k = linkNum(p.get("kwh"));
  const w = linkNum(p.get("gange"));
  // A whole hour 0–23 written as digits; anything else keeps kl. 18, the same fallback as a rejected number.
  const f = p.get("fra")?.trim() ?? "";
  const from = /^\d{1,2}$/.test(f) ? startHour({ from: Number(f) }) : DEFAULT_FROM;
  return {
    preset: preset.id,
    kwh: preset.editableKwh && k !== null && k <= MAX_KWH ? da(k) : own.kwh,
    perWeek: w !== null && w <= MAX_PER_WEEK ? da(w) : own.perWeek,
    ...(from !== DEFAULT_FROM ? { from } : {}),
  };
}

/** How the share row names a calculation it hands over: "din beregning (Elbil, 40 kWh, 5 gange om ugen, start kl. 21)". */
export function moveWhat(m: MoveInputs): string | null {
  if (!moveParams(m)) return null;
  const { preset, kwh, perWeek } = moveValues(m) as { preset: (typeof PRESETS)[number]; kwh: number; perWeek: number };
  const n = (v: number) => fixed(v, v % 1 ? 1 : 0);
  const from = startHour(m);
  return `din beregning (${preset.label}${preset.editableKwh ? `, ${n(kwh)} kWh` : ""}, ${n(perWeek)} ${perWeek === 1 ? "gang" : "gange"} om ugen${from !== DEFAULT_FROM ? `, start kl. ${hh(from)}` : ""})`;
}
