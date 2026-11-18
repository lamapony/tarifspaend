"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CompanyPicker } from "@/components/CompanyPicker";
import { CompanyFlags } from "@/components/CompanyFlags";
import { MoveBlock } from "@/components/MoveBlock";
import { SourceLine } from "@/components/SourceLine";
import { TariffChart } from "@/components/TariffChart";
import { ADDRESS_FINDER_URL } from "@/lib/constants";
import { dayProfile, rowForSeason } from "@/lib/cost";
import { data, DEFAULT_COMPANY } from "@/lib/data";
import { dateDa, fixed, lastDayDa } from "@/lib/format";
import type { Company } from "@/lib/types";

type Season = "vinter" | "sommer";
const STATUS_TEXT = { current: "gælder nu", upcoming: "kommende", expired: "udløbet" } as const;

function readHash(): { slug?: string; season?: Season } {
  if (typeof window === "undefined") return {};
  const p = new URLSearchParams(window.location.hash.slice(1));
  const season = p.get("saeson");
  return { slug: p.get("selskab") ?? undefined, season: season === "sommer" || season === "vinter" ? season : undefined };
}

export function Explorer() {
  const byNumber = useMemo(() => new Map(data.companies.map((c) => [c.number, c])), []);
  const [company, setCompany] = useState<Company>(byNumber.get(DEFAULT_COMPANY) ?? data.companies[0]);
  const [season, setSeason] = useState<Season>("vinter");
  const [kommune, setKommune] = useState("");

  useEffect(() => {
    const h = readHash();
    const c = data.companies.find((x) => x.slug === h.slug);
    if (c) setCompany(c);
    if (h.season) setSeason(h.season);
  }, []);

  const choose = (c: Company, s: Season = season) => {
    setCompany(c);
    setSeason(s);
    history.replaceState(null, "", `#selskab=${c.slug}&saeson=${s}`);
  };

  const winter = rowForSeason(company, "vinter", data.asOf);
  const summer = rowForSeason(company, "sommer", data.asOf);
  const shown = season === "sommer" ? summer ?? winter : winter ?? summer;
  const spot = data.spot.zones[company.zone];
  const profile = shown ? dayProfile(shown.row, spot, data.energinet, data.asOf) : null;
  const winterProfile = winter ? dayProfile(winter.row, spot, data.energinet, data.asOf) : null;
  const summerProfile = summer ? dayProfile(summer.row, spot, data.energinet, data.asOf) : null;
  const kom = data.kommuner.list.find((k) => k.code === kommune);
  const komTotal = kom ? kom.companies.reduce((a, b) => a + b.mps, 0) : 0;

  return (
    <>
      <section aria-labelledby="pick" className="mt-6">
        <h2 id="pick" className="sr-only">Vælg netselskab</h2>
        <CompanyPicker companies={data.companies} value={company} onChange={(c) => choose(c)} />
        <details className="mt-3 text-[16px]">
          <summary className="flex min-h-11 cursor-pointer items-center text-accent">Ved du ikke, hvilket netselskab du har?</summary>
          <div className="mt-1 space-y-3 rounded-[10px] border border-border bg-surface p-4">
            <p className="text-[14px] text-muted">
              Postnummeret afgør ikke netselskabet. Den sikre vej er adressesøgningen hos Green Power Denmark:{" "}
              <a href={ADDRESS_FINDER_URL} target="_blank" rel="noopener noreferrer">
                Find netselskab ud fra adresse
              </a>{" "}
              (åbner elnet.dk). Her kan du se, hvilke netselskaber der har målere i din kommune.
            </p>
            <label htmlFor="kommune" className="block font-semibold">
              Kommune
            </label>
            <select
              id="kommune"
              className="block h-12 w-full rounded-[10px] border border-border bg-surface px-3 text-[16px] text-foreground"
              value={kommune}
              onChange={(e) => setKommune(e.target.value)}
            >
              <option value="">Vælg kommune</option>
              {data.kommuner.list.map((k) => (
                <option key={k.code} value={k.code}>
                  {k.name}
                </option>
              ))}
            </select>
            {kom && (
              <div data-testid="kommune-result">
                <ul className="space-y-1">
                  {kom.companies.map((x) => {
                    const c = byNumber.get(x.number);
                    if (!c) return null;
                    const share = (x.mps / komTotal) * 100;
                    return (
                      <li key={x.number} className="flex items-center justify-between gap-3">
                        <span>
                          {c.name}{" "}
                          <span className="text-[14px] text-muted">
                            <span data-figure="mps">{x.mps.toLocaleString("da-DK")}</span> målere ({share < 1 ? "under 1" : fixed(share, 0)} %)
                          </span>
                        </span>
                        <button
                          type="button"
                          className="min-h-11 shrink-0 rounded-full border border-accent px-4 text-[14px] font-semibold text-accent hover:bg-accent-soft"
                          onClick={() => choose(c)}
                          aria-label={`Vælg ${c.name}`}
                        >
                          Vælg
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <SourceLine kinds={["kommuner"]} note="Antal forbrugsmålere (E17) pr. netselskab i kommunen. Kommunenavne: Danmarks Statistik." />
              </div>
            )}
          </div>
        </details>
      </section>

      <section aria-labelledby="result" className="mt-8 rounded-[10px] border border-border bg-surface p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="result" className="text-[20px] font-semibold leading-tight">
              {company.name}
            </h2>
            <p className="mt-1 text-[14px] text-muted">
              Elspotområde {company.zone} ({company.zone === "DK1" ? "Vestdanmark" : "Østdanmark"}).{" "}
              <Link href={`/netselskab/${company.slug}`}>Alle tariffer for {company.name}</Link>
            </p>
          </div>
          {winter && summer && (
            <div role="radiogroup" aria-label="Sæson" className="flex rounded-full border border-border p-1">
              {(["vinter", "sommer"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={season === s}
                  onClick={() => choose(company, s)}
                  className={`min-h-11 rounded-full px-4 text-[16px] capitalize ${season === s ? "bg-accent font-semibold text-accent-fg" : "text-foreground"}`}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <CompanyFlags company={company} />

        {shown && profile ? (
          <>
            <p className="mt-4 text-[14px] text-muted" data-testid="validity">
              Tarif «{shown.row.note ?? shown.row.code}» ({shown.row.code}, {STATUS_TEXT[shown.status]}), gyldig {dateDa(shown.row.validFrom)} til og med {lastDayDa(shown.row.validTo)}.
              {shown.status !== "current" && " Ikke den tarif, der gælder i dag."}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              {[18, 2].map((h) => (
                <div key={h} className="rounded-[10px] bg-background p-3">
                  <dt className="text-[14px] text-muted">Kl. {String(h).padStart(2, "0")}–{String(h + 1).padStart(2, "0")}, i alt</dt>
                  <dd className="text-[28px] font-semibold leading-tight">
                    {fixed(profile[h].total)} <span className="text-[16px] font-normal">kr./kWh</span>
                  </dd>
                </div>
              ))}
            </dl>
            <TariffChart key={`${company.number}-${season}`} profile={profile} spot={spot} idPrefix="home" />
            <SourceLine
              kinds={["pricelist", "spot"]}
              note={`Nettarif ${shown.row.code} for ${company.name}, Energinets tariffer (40000, 41000) og elafgift (EA-001) fra prislisten. Spotprisen er et dateret gennemsnit for ${company.zone}, ikke dagens pris. Elselskabets eget tillæg og abonnementer er ikke med.`}
            />
          </>
        ) : (
          <p className="mt-4 text-[16px]">Der findes ingen offentliggjort C-tarif for {company.name} i prislisten.</p>
        )}
      </section>

      {shown && profile && (
        <MoveBlock
          company={company}
          profile={profile}
          seasonLabel={season}
          winter={winter && winterProfile ? { row: winter.row, profile: winterProfile } : null}
          summer={summer && summerProfile ? { row: summer.row, profile: summerProfile } : null}
        />
      )}
    </>
  );
}
