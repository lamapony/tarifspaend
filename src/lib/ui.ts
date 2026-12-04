/**
 * The one notice style (row ended, zero tariff, short periods, no row in force, a non-current season): a thin warm rule
 * and ink text. Not a filled block (the warm fill means the 17–21 band) and not warm text (it would sit next to the
 * nettarif orange).
 */
export const NOTICE = "border-l-[3px] border-warn pl-3 text-[0.875rem] text-foreground";

/** The surface panel every data block sits on: full-bleed below 640 px, 16 px padding there, 24 px from 640. */
export const PANEL = "-mx-4 border-y border-border bg-surface px-4 py-4 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6";

/** The one outlined button (kommune "Vælg", "Beregn besparelsen", the 404's ways back): 44 px, 16 px semibold. */
export const OUTLINE_BUTTON =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-accent px-4 text-[1rem] font-semibold text-accent no-underline hover:bg-accent-soft";
