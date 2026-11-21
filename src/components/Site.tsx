import Link from "next/link";
import { Mark } from "@/components/Mark";
import { FOOTER_DISCLAIMER } from "@/lib/constants";
import { data } from "@/lib/data";
import { dateDa } from "@/lib/format";

export function Wordmark() {
  // Approved mark (four bars: lavlast, højlast, spidslast, højlast) next to live text; the text carries the name.
  return (
    <span className="inline-flex items-baseline gap-2 text-[20px] font-semibold tracking-tight text-foreground">
      <Mark height={18} />
      Tarifspænd
    </span>
  );
}

export function Header() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-[46rem] flex-wrap items-center justify-between gap-x-4 px-4">
        <Link href="/" className="flex min-h-11 items-center no-underline" aria-label="Tarifspænd, forside">
          <Wordmark />
        </Link>
        <nav aria-label="Hovedmenu" className="flex text-[16px]">
          <Link href="/netselskaber" className="flex min-h-11 items-center px-2 text-foreground no-underline hover:underline">
            Netselskaber
          </Link>
          <Link href="/metode" className="flex min-h-11 items-center px-2 text-foreground no-underline hover:underline">
            Metode
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-12 border-t border-border">
      <div className="mx-auto max-w-[46rem] space-y-2 px-4 py-8 text-[14px] text-muted">
        <p className="font-semibold text-foreground">{FOOTER_DISCLAIMER}</p>
        <p>
          Tariffer pr. {dateDa(data.asOf)} fra Energinets DataHub-prisliste. Indeholder data fra Energi Data Service (www.energidataservice.dk), brugt efter vilkårene «Conditions for use of Danish public-sector data».
        </p>
        <p>
          Ingen cookies, ingen sporing. Det du vælger og skriver, bliver i din browser.{" "}
          <Link href="/metode" className="whitespace-nowrap">Sådan regner vi</Link>
        </p>
      </div>
    </footer>
  );
}

export function SampleBanner() {
  if (!data.sample) return null;
  return (
    <div role="alert" className="bg-warn-bg px-4 py-3 text-center text-[16px] font-semibold text-warn">
      Eksempeldata, ikke rigtige tal
    </div>
  );
}

export function Page({ children }: { children: React.ReactNode }) {
  // A column at least one screen tall, so the footer sits at the bottom of short pages (404) instead of mid-screen.
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#indhold" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:bg-surface focus:p-2">
        Spring til indhold
      </a>
      <SampleBanner />
      <Header />
      <main id="indhold" className="mx-auto w-full max-w-[46rem] flex-1 px-4 pt-6 sm:pt-10">
        {children}
      </main>
      <Footer />
    </div>
  );
}
