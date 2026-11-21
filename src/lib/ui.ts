/**
 * The one notice style (row ended, zero tariff, short periods, no row in force, a non-current season): a thin warm rule
 * and ink text. Not a filled block (the warm fill means the 17–21 band) and not warm text (it would sit next to the
 * nettarif orange).
 */
export const NOTICE = "border-l-[3px] border-warn pl-3 text-[14px] text-foreground";


/** Redesign v2 round 1 compares two compositions (docs/redesign/ROUNDS.md); the build flag picks one. */
export const VARIANT: "a" | "b" = process.env.NEXT_PUBLIC_V2_VARIANT === "b" ? "b" : "a";
