// Danish number and date formatting. `published` never rounds: it prints the value exactly as in the data.

/** A published price exactly as stored (all decimals), Danish decimal comma. */
export const published = (v: number | null): string => (v === null ? "Ikke offentliggjort" : String(v).replace(".", ","));

/** A computed figure rounded for display. */
export const fixed = (v: number | null, digits = 2): string =>
  v === null ? "Mangler" : v.toLocaleString("da-DK", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "37,16 kr." with a no-break space, so the amount and "kr." never part at a line end. */
export const kr = (v: number | null, digits = 2): string => (v === null ? "Mangler" : `${fixed(v, digits)}\u00a0kr.`);

export const wholeKr = (v: number | null): string =>
  v === null ? "Mangler" : `${Math.round(v).toLocaleString("da-DK")}\u00a0kr.`;

const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];

/**
 * "2026-10-01" -> "1. oktober 2026" (a no-break space after the day, so "1." never ends a line on a phone). A missing
 * date reads as unknown, never as a made-up date.
 */
export function dateDa(d: string | null): string {
  if (!d) return "ukendt dato";
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return `${day}.\u00a0${MONTHS[m - 1]} ${y}`;
}

/**
 * Pipeline text with ISO dates ("ValidFrom 2014-01-01 til 2027-12-23", "2026-10") read in Danish: "1. januar 2014",
 * "oktober 2026", with no-break spaces so a date never splits across lines. Display only; the text itself stays as the
 * pipeline wrote it.
 */
export function isoDatesDa(text: string): string {
  return text
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m) => dateDa(m).replace(/ /g, "\u00a0"))
    .replace(/\b(\d{4})-(\d{2})\b(?!-)/g, (m, y: string, mo: string) => (Number(mo) >= 1 && Number(mo) <= 12 ? `${MONTHS[Number(mo) - 1]}\u00a0${y}` : m));
}

/** A manifest period as reader text: the DataHub field name becomes Danish ("ValidFrom 2014-01-01 til …" -> "Startdato fra 1. januar 2014 til …"). */
export const manifestPeriodDa = (text: string): string => isoDatesDa(text.replace(/^ValidFrom /, "Startdato fra "));

/** The last day a row applies (ValidTo is exclusive): "2027-01-01" -> "31. december 2026". Open-ended: "uden slutdato". */
export function lastDayDa(validTo: string | null): string {
  if (!validTo) return "uden slutdato";
  const d = new Date(`${validTo}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return dateDa(d.toISOString().slice(0, 10));
}

/** "til og med 31. december 2026", or "uden slutdato" for an open-ended row (never "til og med uden slutdato"). */
export const untilDa = (validTo: string | null): string => (validTo ? `til og med ${lastDayDa(validTo)}` : "uden slutdato");

/** "1. oktober 2026 til og med 31. december 2026", or "fra 1. oktober 2026, uden slutdato" for an open-ended row. */
export const periodDa = (validFrom: string, validTo: string | null): string =>
  validTo ? `${dateDa(validFrom)} til og med ${lastDayDa(validTo)}` : `fra ${dateDa(validFrom)}, uden slutdato`;

export const hh = (h: number) => String(h % 24).padStart(2, "0");
/** 18 -> "18–19" */
export const hourRange = (h: number) => `${hh(h)}–${hh(h + 1)}`;

/** A typed amount (kWh per run, runs per week): a number above 0 and below 1,000, Danish or English decimal; else null. */
export function parseNum(s: string): number | null {
  const t = s.trim();
  const v = Number(t.replace(",", "."));
  return t !== "" && Number.isFinite(v) && v > 0 && v < 1000 ? v : null;
}
