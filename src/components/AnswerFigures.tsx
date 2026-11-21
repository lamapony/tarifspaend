import { fixed, hourRange } from "@/lib/format";
import { priceGap, type Components } from "@/lib/cost";

const pct = (v: number) => `${fixed(v * 100, 0)} %`;

/** One sentence on what the gap is made of (nettarif first: it is the subject). Null when there is nothing honest to say. */
export function gapCaption(profile: Components[]): string | null {
  const g = priceGap(profile);
  if (!g || g.gap <= 0 || g.gridShare === null) return null;
  const rest = g.spotShare !== null && Math.abs(g.gridShare + g.spotShare - 1) < 1e-9;
  if (Math.abs(g.gridShare) < 0.005) return "Nettariffen er den samme i de to timer, så hele forskellen er spotgennemsnittet.";
  if (g.gridShare < 0) return "Nettariffen er lavere kl. 18–19 end kl. 02–03; forskellen kommer fra spotgennemsnittet.";
  if (g.gridShare > 1) return "Hele forskellen er nettarif; spotgennemsnittet er lavere kl. 18–19 end kl. 02–03.";
  // "Med moms": the readout lists nettarif ekskl. moms, so the basis is named (the share is the same either way).
  return `Med moms står nettariffen for ${pct(g.gridShare)} af forskellen${rest ? ", resten er spotgennemsnittet" : ""}.`;
}

/** The finding the chart proves: "Kl. 18–19 koster en kWh 2,11 kr. mere end kl. 02–03". Falls back to the label. */
export function gapTitle(profile: Components[]): string {
  const g = priceGap(profile);
  if (!g || g.gap <= 0) return "Pris pr. kWh, time for time";
  return `Kl. ${hourRange(18)} koster en kWh ${fixed(g.gap)} kr. mere end kl. ${hourRange(2)}`;
}

/**
 * The answer: the whole price per kWh at 18–19 and at 02–03, incl. moms (computed totals, 2 decimals). With `finding`,
 * a title stating the gap sits above and a caption naming the nettarif share below; otherwise the plain label title.
 */
export function AnswerFigures({
  profile,
  finding = false,
  as: H = "h3",
  id,
}: {
  profile: Components[];
  finding?: boolean;
  as?: "h2" | "h3";
  id?: string;
}) {
  const caption = finding ? gapCaption(profile) : null;
  return (
    <div data-testid="answer">
      <H id={id} className={finding ? "text-[20px] font-semibold leading-snug" : H === "h2" ? "text-[20px] font-semibold" : "text-[16px] font-semibold"} data-testid="answer-title">
        {finding ? gapTitle(profile) : "Pris pr. kWh, time for time"}
      </H>
      <dl className="mt-3 grid grid-cols-2 divide-x divide-border" data-testid="answer-figures">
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
      {caption && (
        <p className="mt-3 text-[16px]" data-testid="gap">
          {caption}
        </p>
      )}
    </div>
  );
}
