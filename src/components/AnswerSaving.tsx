import type { ReactNode } from "react";
import { zeroGrid, type Components } from "@/lib/cost";
import { hh, kr } from "@/lib/format";
import { DEFAULT_MOVE, runMove } from "@/lib/moveLink";

/** The run the line states, or null when it is not shown (see below). */
export function answerRun(profile: Components[]) {
  const run = zeroGrid(profile) ? null : runMove(profile.map((p) => p.total), DEFAULT_MOVE);
  return run && run.move.saving >= 0.005 ? run : null;
}

/**
 * The calculator's opening figure (first preset: Elbil, 18 kWh, from kl. 18) as one line under the answer, for the
 * home page and the company page. Not shown when kl. 18 is already the cheapest start (nothing to save), nor on a row
 * published as 0 in every hour: a saving from spot alone, stated under the answer, reads as the visitor's whole saving.
 * It never follows what the visitor types in the calculator: a line above the inputs that changed height would move the
 * box under the finger.
 */
export function AnswerSaving({ profile, link }: { profile: Components[]; link: ReactNode }) {
  const run = answerRun(profile);
  if (!run) return null;
  return (
    <p className="mt-3 text-[1rem]" data-testid="answer-saving">
      {run.preset.label} ({String(run.kwh).replace(".", ",")}&nbsp;kWh) startet kl.&nbsp;{hh(run.move.to)} i stedet for kl.&nbsp;{hh(run.from)}: du
      sparer <span className="whitespace-nowrap font-semibold">{kr(run.move.saving)}</span> pr.&nbsp;gang. {link}
    </p>
  );
}
