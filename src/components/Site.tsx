import { CarryLink } from "@/components/CarryLink";
import { Mark } from "@/components/Mark";
import { FOOTER_DISCLAIMER } from "@/lib/constants";
import { data } from "@/lib/data";
import { dateDa } from "@/lib/format";

export function Wordmark() {
  // Approved mark (four bars: lavlast, højlast, spidslast, højlast) next to live text; the text carries the name.
  return (
    <span className="inline-flex items-baseline gap-2 text-[1.25rem] font-semibold tracking-tight text-foreground">
      <Mark height={18} />
      Tarifspænd
    </span>
  );
}

type Section = "netselskaber" | "metode";
const NARROW = "max-w-[46rem]";
const WIDE = "max-w-[46rem] lg:max-w-[76rem]";
// The site's own links carry the company chosen on the home page (CarryLink), so leaving home does not cost the choice.
const NAV: { id: Section; label: string }[] = [
  { id: "netselskaber", label: "Netselskaber" },
  { id: "metode", label: "Metode" },
];

export function Header({ current, wide = false }: { current?: Section; wide?: boolean }) {
  return (
    <header className="border-b border-border bg-surface">
      {/* One line from about 339 px on macOS and 353 px on Linux Chromium (the primary phone is 360): the nav's last link
          hangs its padding into the page margin (its text ends on the content edge), and there is no column gap, because
          the first link's own 8 px padding already parts it from the wordmark. Linux lays Plex out in whole pixels, 14 px
          wider here; with the old 8 px gap the header needed 361 px there and wrapped to 89 px on every page. */}
      <div className={`mx-auto flex ${wide ? WIDE : NARROW} flex-wrap items-center justify-between px-4`}>
        <CarryLink to="home" className="flex min-h-11 items-center no-underline" aria-label="Tarifspænd, forside">
          <Wordmark />
        </CarryLink>
        <nav aria-label="Hovedmenu" className="-mr-2 flex text-[1rem]">
          {/* The current section: semibold with a petrol underline (aria-current), so the visitor knows where they are. */}
          {NAV.map((n) => (
            <CarryLink
              key={n.id}
              to={n.id}
              aria-current={current === n.id ? "page" : undefined}
              className={`flex min-h-11 items-center px-2 text-foreground hover:underline ${
                current === n.id ? "font-semibold underline decoration-accent decoration-2 underline-offset-[6px]" : "no-underline"
              }`}
            >
              {/* Each label keeps its semibold width on every page, so marking the current page never widens the nav:
                  at 360 px the semibold "Netselskaber" pushed the nav onto a second line on the ranking and every
                  company page (44 px of the first screen). The hidden copy is aria-hidden, so the name is read once. */}
              <span className="grid justify-items-center">
                <span className="col-start-1 row-start-1">{n.label}</span>
                <span aria-hidden="true" className="invisible col-start-1 row-start-1 font-semibold">
                  {n.label}
                </span>
              </span>
            </CarryLink>
          ))}
        </nav>
      </div>
    </header>
  );
}

export function Footer({ wide = false }: { wide?: boolean }) {
  return (
    <footer className="mt-12 border-t border-border">
      <div className={`mx-auto ${wide ? WIDE : NARROW} space-y-2 px-4 py-8 text-[0.875rem] text-muted`}>
        <p className="font-semibold text-foreground">{FOOTER_DISCLAIMER}</p>
        <p>
          Tariffer pr. {dateDa(data.asOf)} fra Energinets DataHub-prisliste. Indeholder data fra Energi Data Service (www.energidataservice.dk), brugt efter vilkårene «Conditions for use of Danish public-sector data».
        </p>
        <p>
          Ingen cookies, ingen sporing. Det du vælger og skriver, bliver i din browser.{" "}
          <CarryLink to="metode" className="whitespace-nowrap">Sådan regner vi</CarryLink>
        </p>
      </div>
    </footer>
  );
}

export function SampleBanner() {
  if (!data.sample) return null;
  return (
    <div role="alert" className="bg-warn-bg px-4 py-3 text-center text-[1rem] font-semibold text-warn">
      Eksempeldata, ikke rigtige tal
    </div>
  );
}

/** `wide`: a page whose result has two columns from 1024 px (header and footer follow the same width). */
export function Page({ children, current, wide = false }: { children: React.ReactNode; current?: Section; wide?: boolean }) {
  // A column at least one screen tall, so the footer sits at the bottom of short pages (404) instead of mid-screen.
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#indhold" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:bg-surface focus:p-2">
        Spring til indhold
      </a>
      <SampleBanner />
      <Header current={current} wide={wide} />
      <main id="indhold" className={`mx-auto w-full ${wide ? WIDE : NARROW} flex-1 px-4 pt-6 sm:pt-10`}>
        {children}
      </main>
      <Footer wide={wide} />
    </div>
  );
}
