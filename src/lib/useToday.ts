"use client";

import { useEffect, useState } from "react";
import { danishDate, effectiveDate } from "./today";

/**
 * The visitor's Danish date. The static HTML (and the first client render, so hydration matches) uses the snapshot date
 * asOf; right after mount the screen switches to today. `today` is null until then.
 */
export function useToday(asOf: string): { date: string; today: string | null } {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(danishDate(new Date())), []);
  return { date: effectiveDate(asOf, today), today };
}
