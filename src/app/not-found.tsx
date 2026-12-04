import type { Metadata } from "next";
import Link from "next/link";
import { GuessCompany } from "@/components/GuessCompany";
import { Page } from "@/components/Site";
import { data } from "@/lib/data";
import { GUESS_SCRIPT, kommuneKeys } from "@/lib/guess";
import { kommuneSlug } from "@/lib/meters";

export const metadata: Metadata = {
  title: "Siden findes ikke | Tarifspænd",
  description: "Siden findes ikke. Find dit netselskab på listen eller gå til forsiden.",
  robots: { index: false, follow: true },
  openGraph: null,
  twitter: null,
};

export default function NotFound() {
  // Most broken links point at a company page with a mistyped name, so the 404 lists every company page (static links,
  // no JavaScript needed).
  const companies = [...data.companies].sort((a, b) => a.name.localeCompare(b.name, "da"));
  // A mistyped kommune page address ("/kommune/kobenhavn") is offered its kommune page (GuessCompany, KOMMUNE_PATH).
  const kommuner = [...data.kommuner.list]
    .sort((a, b) => a.name.localeCompare(b.name, "da"))
    .map((k) => ({ slug: kommuneSlug(k.name), name: k.name, keys: kommuneKeys(k.name) }));
  return (
    <Page>
      <h1 className="text-[1.75rem] font-semibold leading-tight sm:text-[2.25rem]">Siden findes ikke</h1>
      <p className="mt-2 text-[1rem] text-muted">Adressen er forkert, eller siden er flyttet.</p>
      <GuessCompany companies={companies.map((c) => ({ slug: c.slug, name: c.name, number: c.number }))} kommuner={kommuner} />
      {/* Shows the guess from the address before the first paint, so it does not push the links below down later. */}
      <script dangerouslySetInnerHTML={{ __html: GUESS_SCRIPT }} />
      {/* The two ways back as 44 px rows, not inline links in a sentence. */}
      <ul className="mt-4 text-[1rem]">
        <li>
          <Link href="/" className="flex min-h-11 items-center">
            Forsiden: prisen time for time
          </Link>
        </li>
        <li>
          <Link href="/netselskaber" className="flex min-h-11 items-center">
            Alle netselskaber efter nettarif
          </Link>
        </li>
      </ul>
      <section aria-labelledby="selskaber" className="mt-12">
        <h2 id="selskaber" className="text-[1.25rem] font-semibold leading-snug">
          Ledte du efter et netselskab?
        </h2>
        {/* Funnel 2026-11-26 (c): a visitor who does not know which company is theirs got 35 names to pick from and no
            way to find out; the ranking (2026-11-25 (f)) and the company page (2026-11-25 (m)) already open the home page's kommune helper.
            Same link: on the preset, still called a preset, so no company is chosen for the visitor. Static, no CLS. */}
        <p className="mt-1 text-[0.875rem] text-muted" data-testid="notfound-kommune">
          Ved du ikke, hvilket du har?{" "}
          <Link href="/#vis=kommune" prefetch={false} className="inline-flex min-h-11 items-center">
            Find det ud fra kommune eller adresse
          </Link>
        </p>
        <ul className="mt-3 gap-x-6 text-[1rem] sm:columns-2">
          {companies.map((c) => (
            <li key={c.number} className="break-inside-avoid">
              <Link href={`/netselskab/${c.slug}`} prefetch={false} className="flex min-h-11 items-center">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
