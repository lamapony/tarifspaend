// Danish number and date formatting. `published` never rounds: it prints the value exactly as in the data.

/** A published price exactly as stored (all decimals), Danish decimal comma. */
export const published = (v: number | null): string => (v === null ? "Ikke offentliggjort" : String(v).replace(".", ","));

/** A computed figure rounded for display. */
export const fixed = (v: number | null, digits = 2): string =>
  v === null ? "Mangler" : v.toLocaleString("da-DK", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const kr = (v: number | null, digits = 2): string => (v === null ? "Mangler" : `${fixed(v, digits)} kr.`);

export const wholeKr = (v: number | null): string =>
  v === null ? "Mangler" : `${Math.round(v).toLocaleString("da-DK")} kr.`;

const MONTHS = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];

/** "2026-10-01" -> "1. oktober 2026" */
export function dateDa(d: string | null): string {
  if (!d) return "ingen slutdato";
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return `${day}. ${MONTHS[m - 1]} ${y}`;
}

/** The last day a row applies (ValidTo is exclusive): "2027-01-01" -> "31. december 2026". */
export function lastDayDa(validTo: string | null): string {
  if (!validTo) return "indtil videre";
  const d = new Date(`${validTo}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return dateDa(d.toISOString().slice(0, 10));
}

export const hh = (h: number) => String(h % 24).padStart(2, "0");
/** 18 -> "18–19" */
export const hourRange = (h: number) => `${hh(h)}–${hh(h + 1)}`;
