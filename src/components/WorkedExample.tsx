"use client";

import Link from "next/link";
import { useNamedCompany } from "@/lib/carried";

/** One company's kl. 18–19 price, already formatted on the server (the page ships no tariff data to the browser). */
export type Example = { slug: string; name: string; spot: string; grid: string; energinet: string; elafgift: string; total: string };

/**
 * The method page's worked example under the formula. It is there so a sceptic can rebuild a figure they saw, so it is
 * worked for the company the visitor came with (`?selskab=`, or carried from the home page in this tab); the static
 * HTML and a visit without a company show the preset, which is also what the home page shows then.
 */
export function WorkedExample({ examples, preset, date }: { examples: Example[]; preset: string; date: string }) {
  const ex = useNamedCompany(examples) ?? examples.find((e) => e.slug === preset);
  if (!ex) return null;
  return (
    <p className="mt-3 border-t border-border pt-3 text-[1rem]" data-testid="worked-example">
      <strong>Eksempel:</strong> {ex.name} kl.{" "}18–19 pr. {date}: (<span className="whitespace-nowrap">{ex.spot} spot</span> +{" "}
      <span className="whitespace-nowrap">{ex.grid} nettarif</span> + <span className="whitespace-nowrap">{ex.energinet} Energinet</span> +{" "}
      <span className="whitespace-nowrap">{ex.elafgift} elafgift</span>)&nbsp;×&nbsp;1,25 ={" "}
      <span className="whitespace-nowrap font-semibold" data-testid="worked-total">
        {ex.total} kr./kWh
      </span>
      . Spot, Energinet og elafgift er afrundet her; summen er regnet med alle decimaler.{" "}
      <Link href={`/#selskab=${ex.slug}`} prefetch={false}>
        Se samme time på forsiden
      </Link>
      .
    </p>
  );
}
