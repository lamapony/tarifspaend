import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page } from "@/components/Site";
import { SourceLine } from "@/components/SourceLine";
import { ADDRESS_FINDER_URL } from "@/lib/constants";
import { companyByNumber, data } from "@/lib/data";
import { isoDatesDa } from "@/lib/format";
import { andList, kommuneBySlug, kommuneCompanies, kommuneSlug, kommuneTowns, mainCompany, majorCompanies, shareDa, soleCompany } from "@/lib/meters";
import { pageMeta } from "@/lib/seo";
import { OUTLINE_BUTTON, PANEL } from "@/lib/ui";
import byerFile from "../../../../data/byer.json";

/**
 * Funnel 2026-11-27 (a): one static page per kommune, "/kommune/<navn>" (T4 from a search). A searcher who types
 * "netselskab Aarhus" or "hvem er mit netselskab Vejle" had no page to land on: the kommune helper lives behind a
 * disclosure on the home page and needs JavaScript. The page answers from the same E17 meter counts as the helper (sole
 * company, over 99 %, the over-99 % group, else the list), links each company to its page (the answer figures are in its
 * first screen) and, where more than one company has meters, opens the home helper on this kommune to compare prices.
 * No price is printed here: the meter counts do not depend on the visitor's date, the prices do.
 */
export const dynamicParams = false;
export function generateStaticParams() {
  return data.kommuner.list.map((k) => ({ slug: kommuneSlug(k.name) }));
}

const byer = (byerFile as { byer: Record<string, string[]> }).byer;
const kommuneName = (code: string) => data.kommuner.list.find((x) => x.code === code)?.name ?? null;

const name = (n: string) => companyByNumber(n)?.name ?? `netselskab nr. ${n}`;
/** "november 2026" from the meter data's month ("2026-11"). */
const monthDa = () => isoDatesDa(data.kommuner.month).replace(/ /g, " ");

/** The answer in one sentence, the helper's own words, used for the page head and its search snippet. */
function answer(k: (typeof data.kommuner.list)[number]): string {
  const rows = kommuneCompanies(k);
  const sole = soleCompany(k);
  if (sole) return `Kun ${name(sole)} har forbrugsmålere i ${k.name}, så bor du i kommunen, er det dit netselskab.`;
  const main = mainCompany(k);
  if (main)
    return `${name(main.number)} har ${main.mps.toLocaleString("da-DK")} af de ${main.total.toLocaleString("da-DK")} forbrugsmålere i ${k.name} (over 99 %), så bor du i kommunen, er det næsten sikkert dit netselskab.`;
  const major = majorCompanies(k);
  if (major)
    return `${andList(major.numbers.map(name))} har tilsammen over 99 % af forbrugsmålerne i ${k.name}. Hvilket af dem du har, afhænger af adressen.`;
  if (rows.length === 0) return `Ingen netselskaber har forbrugsmålere i ${k.name} i data.`;
  return `${rows.length} netselskaber har forbrugsmålere i ${k.name}: ${andList(rows.map((r) => name(r.number)))}. Hvilket af dem du har, afhænger af adressen.`;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const k = kommuneBySlug((await params).slug, data.kommuner.list);
  if (!k) return {};
  return pageMeta({
    title: `Netselskab i ${k.name}: hvem ejer elnettet | Tarifspænd`,
    description: `${answer(k)} Forbrugsmålere pr. netselskab, ${monthDa()}.`,
    path: `/kommune/${kommuneSlug(k.name)}`,
  });
}

export default async function KommunePage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const k = kommuneBySlug(slug, data.kommuner.list);
  if (!k) notFound();
  const rows = kommuneCompanies(k);
  const sole = soleCompany(k);
  const main = mainCompany(k);
  // The company the kommune names (one with meters, or one with over 99 %): its page is the next step.
  const named = companyByNumber(sole ?? main?.number ?? "");
  const towns = kommuneTowns(k.code, byer);
  return (
    <Page>
      <h1 className="text-[1.75rem] font-semibold leading-tight sm:text-[2.25rem]">Netselskab i {k.name}</h1>
      <p className="mt-2 text-[1rem] text-muted">Forbrugsmålere pr. netselskab i kommunen, {monthDa()}.</p>
      <section className={`mt-6 ${PANEL}`} aria-labelledby="kommune-answer">
        <h2 id="kommune-answer" className="sr-only">
          Hvilket netselskab har du i {k.name}?
        </h2>
        <p className="max-w-[36rem] text-[1.125rem] leading-snug" data-testid="kommune-page-answer">
          {answer(k)}
        </p>
        {named && (
          <p className="mt-4">
            <Link href={`/netselskab/${named.slug}`} prefetch={false} className={OUTLINE_BUTTON} data-testid="kommune-page-next">
              Se prisen hos {named.name}
            </Link>
          </p>
        )}
        {!sole && rows.length > 1 && (
          <>
            <p className="mt-4 max-w-[36rem] text-[0.875rem] text-muted">
              {/* The answer above already says it depends on the address, except under a named main company. */}
              {main ? "Netselskabet afhænger af adressen, ikke af kommunen. " : ""}Den sikre vej er adressesøgningen hos Green Power Denmark:{" "}
              <a href={ADDRESS_FINDER_URL} target="_blank" rel="noopener noreferrer">
                Find netselskab ud fra adresse
              </a>{" "}
              (åbner elnet.dk).
            </p>
            {/* The home helper prices each company kl. 18–19 on the visitor's date, with "Vælg" on each. */}
            <p className="mt-2 text-[1rem]">
              <Link href={`/#vis=kommune&kommune=${slug}`} prefetch={false} className="inline-flex min-h-11 items-center" data-testid="kommune-page-compare">
                Sammenlign hele prisen kl. 18–19 hos de {rows.length} selskaber
              </Link>
            </p>
          </>
        )}
        <p className="mb-1 mt-4 text-[0.875rem] text-muted">Netselskabets forbrugsmålere i kommunen og deres andel af alle målere der:</p>
        <ul className="max-w-[36rem] space-y-1">
          {rows.map((r) => {
            const c = companyByNumber(r.number);
            return (
              <li key={r.number} className="flex flex-wrap justify-between gap-x-3" data-testid="kommune-page-company">
                {c ? (
                  <Link href={`/netselskab/${c.slug}`} prefetch={false} className="inline-flex min-h-11 items-center">
                    {c.name}
                  </Link>
                ) : (
                  <span className="inline-flex min-h-11 items-center">netselskab nr. {r.number}</span>
                )}
                <span className="self-center text-[0.875rem] text-muted">
                  <span data-figure="mps">{r.mps.toLocaleString("da-DK")}</span>&nbsp;{r.mps === 1 ? "måler" : "målere"}{" "}
                  <span className="whitespace-nowrap">({shareDa(r.share)} %)</span>
                </span>
              </li>
            );
          })}
        </ul>
        {/* Funnel 2026-11-27 (b): the towns in the kommune, so a searcher who knows the town ("netselskab Hinnerup") lands
            here and a visitor can check that their town is in this kommune. Under the list, so nothing above it moves. A name
            listed in other kommuner too (a town over a border, or another town by that name) links their pages. */}
        {towns.length > 0 && (
          <>
            <p className="mb-1 mt-4 text-[0.875rem] text-muted">Byer i {k.name}. Bor du i en af dem, er det svaret ovenfor, der gælder:</p>
            <p className="max-w-[36rem] text-[1rem]" data-testid="kommune-page-towns">
              {towns.map((t, i) => {
                const others = t.others
                  .map((c) => ({ code: c, name: kommuneName(c) }))
                  .filter((o): o is { code: string; name: string } => o.name !== null)
                  .sort((a, b) => a.name.localeCompare(b.name, "da"));
                return (
                  <span key={t.town} data-town={t.town}>
                    {i > 0 ? ", " : ""}
                    {t.town}
                    {others.length > 0 && (
                      <>
                        {" "}
                        (også i{" "}
                        {others.map((o, j) => (
                          <span key={o.code}>
                            {j === 0 ? "" : j === others.length - 1 ? " og " : ", "}
                            <Link href={`/kommune/${kommuneSlug(o.name)}`} prefetch={false}>
                              {o.name}
                            </Link>
                          </span>
                        ))}
                        )
                      </>
                    )}
                  </span>
                );
              })}
              .
            </p>
          </>
        )}
        <SourceLine
          kinds={towns.length > 0 ? ["kommuner", "bynavne"] : ["kommuner"]}
          note="Antal forbrugsmålere (E17) pr. netselskab i kommunen. Kommunenavne: Danmarks Statistik."
        />
      </section>
      <p className="mt-6 text-[1rem]">
        <Link href="/#vis=kommune" prefetch={false} className="inline-flex min-h-11 items-center">
          Find dit netselskab ud fra en anden kommune eller adresse
        </Link>
      </p>
    </Page>
  );
}
