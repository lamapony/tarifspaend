"use client";

import { data } from "@/lib/data";
import { useToday } from "@/lib/useToday";

/**
 * The status line of a published period on the static company page, decided on the visitor's Danish date. The page is
 * built on asOf, so a row listed as "Kommende" may be in force by the time it is read (Aal's few-day slices, every
 * company on 1 January before the refresh is merged), and one may have ended. Such a row says "Gælder nu" or
 * "Tidligere"; every other row keeps its static label ("Gælder pr. <asOf>" stays while it is still true). The static
 * HTML and the first render use the static label, so hydration matches.
 */
export function PeriodLabel({ validFrom, validTo, label }: { validFrom: string; validTo: string | null; label: string }) {
  const { today } = useToday(data.asOf);
  let text = label;
  if (today !== null && today > data.asOf) {
    if (validTo !== null && validTo <= today) text = "Tidligere";
    else if (validFrom > data.asOf && validFrom <= today) text = "Gælder nu";
  }
  return (
    <span data-testid="period-label" data-status={text === label ? undefined : text === "Gælder nu" ? "now" : "ended"}>
      {text}
    </span>
  );
}

