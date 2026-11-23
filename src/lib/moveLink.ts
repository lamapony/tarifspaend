import { CHARGER_KW, PRESETS } from "@/lib/constants";
import { MAX_MOVE_HOURS, MAX_PER_WEEK } from "@/lib/cost";
import { fixed, parseNum } from "@/lib/format";

/**
 * The "Flyt forbruget" inputs as the visitor typed them, and their part of the shared link
 * (`&flyt=elbil&kwh=40&gange=5`). A friend who opens "Del linket" sees the saving the sender saw, not the preset's.
 * Nothing is stored: the link is the only place the numbers go, and only when the visitor shares it.
 */
export type MoveInputs = { preset: string; kwh: string; perWeek: string };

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
  if (preset.id === DEFAULT_MOVE.preset && !otherKwh && !otherWeek) return "";
  return `&flyt=${preset.id}${otherKwh ? `&kwh=${kwh}` : ""}${otherWeek ? `&gange=${perWeek}` : ""}`;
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
  return {
    preset: preset.id,
    kwh: preset.editableKwh && k !== null && k <= MAX_KWH ? da(k) : own.kwh,
    perWeek: w !== null && w <= MAX_PER_WEEK ? da(w) : own.perWeek,
  };
}

/** How the share row names a calculation it hands over: "din beregning (Elbil, 40 kWh, 5 gange om ugen)". */
export function moveWhat(m: MoveInputs): string | null {
  if (!moveParams(m)) return null;
  const { preset, kwh, perWeek } = moveValues(m) as { preset: (typeof PRESETS)[number]; kwh: number; perWeek: number };
  const n = (v: number) => fixed(v, v % 1 ? 1 : 0);
  return `din beregning (${preset.label}${preset.editableKwh ? `, ${n(kwh)} kWh` : ""}, ${n(perWeek)} ${perWeek === 1 ? "gang" : "gange"} om ugen)`;
}
