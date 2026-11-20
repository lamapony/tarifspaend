import { fixed, hourRange } from "@/lib/format";
import type { Components } from "@/lib/cost";

/** The answer: the whole price per kWh at 18–19 and at 02–03, incl. moms (computed totals, 2 decimals). */
export function AnswerFigures({ profile }: { profile: Components[] }) {
  return (
    <dl className="mt-3 grid grid-cols-2 divide-x divide-border">
      {([18, 2] as const).map((h, i) => (
        <div key={h} className={i ? "pl-4" : "pr-4"}>
          {/* Fixed hours (evening peak and night), not the day's extremes: the label says which hour it is. */}
          <dt className="text-[14px] text-muted">
            <span className="whitespace-nowrap">Hele prisen kl. {hourRange(h)},</span> <span className="whitespace-nowrap">inkl. moms</span>
          </dt>
          <dd className="text-[28px] font-semibold leading-tight">
            {fixed(profile[h].total)}&nbsp;<span className="text-[16px] font-normal">kr./kWh</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
