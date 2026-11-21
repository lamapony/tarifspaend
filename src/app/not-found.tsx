import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Site";
import { data } from "@/lib/data";

export const metadata: Metadata = { title: "Siden findes ikke | Tarifspænd", robots: { index: false, follow: true } };

export default function NotFound() {
  // Most broken links point at a company page with a mistyped name, so the 404 lists every company page (static links,
  // no JavaScript needed).
  const companies = [...data.companies].sort((a, b) => a.name.localeCompare(b.name, "da"));
  return (
    <Page>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">Siden findes ikke</h1>
      <p className="mt-3 text-[16px] leading-relaxed">
        Adressen er forkert eller siden er flyttet. Gå til <Link href="/">forsiden</Link> eller se <Link href="/netselskaber">ranglisten over alle netselskaber</Link>.
      </p>
      <section aria-labelledby="selskaber" className="mt-10">
        <h2 id="selskaber" className="text-[20px] font-semibold">
          Ledte du efter et netselskab?
        </h2>
        <ul className="mt-3 gap-x-6 text-[16px] sm:columns-2">
          {companies.map((c) => (
            <li key={c.number} className="break-inside-avoid">
              <Link href={`/netselskab/${c.slug}`} className="flex min-h-11 items-center">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
