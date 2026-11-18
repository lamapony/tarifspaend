// Every figure the site uses that is NOT in the fetched data lives here, with a source and the date it was checked.
// The method page (/metode) lists them. Prices themselves (nettarif, Energinet tariffs, elafgift) come from data/.

export type Sourced<T> = { value: T; label: string; source: string; url: string; verifiedOn: string };

/** Canonical origin. Set NEXT_PUBLIC_SITE_URL to the real domain; robots stays noindex until then. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tarifspaend.pages.dev").replace(/\/$/, "");
export const IS_REAL_DOMAIN = !!process.env.NEXT_PUBLIC_SITE_URL && !/\.pages\.dev$/.test(new URL(SITE_URL).hostname);

export const MOMS_C: Sourced<number> = {
  value: 0.25,
  label: "Moms",
  source: "Momsloven § 33, stk. 1: «Afgiften udgør 25 pct. af afgiftsgrundlaget»",
  url: "https://www.retsinformation.dk/eli/lta/2024/209",
  verifiedOn: "2026-11-18",
};
export const MOMS = MOMS_C.value;

/**
 * Statutory elafgift for 2026 (øre/kWh excl. moms ÷ 100 = kr./kWh). The site uses the DataHub charge EA-001 from the
 * fetched price list; this constant only cross-checks it (unit test fails if they differ).
 */
export const ELAFGIFT_2026: Sourced<number> = {
  value: 0.008,
  label: "Elafgift 2026 (almindelig sats)",
  source: "Den juridiske vejledning, E.A.4.3.6.1: 0,8 øre/kWh i 2026 og 2027 (lov nr. 1775 af 29.12.2025)",
  url: "https://info.skat.dk/data.aspx?oid=2061620",
  verifiedOn: "2026-11-18",
};

/** Tarifmodel 3.0 clock for C customers (households), same all year; seasons change the price, not the hours. */
export const TIME_BANDS: Sourced<{ name: "lavlast" | "højlast" | "spidslast"; hours: string }[]> = {
  value: [
    { name: "lavlast", hours: "00–06" },
    { name: "højlast", hours: "06–17 og 21–24" },
    { name: "spidslast", hours: "17–21" },
  ],
  label: "Tidsperioder (Tarifmodel 3.0, C-kunder)",
  source: "Forsyningstilsynet: Bilag til principnotat til Tarifmodel 3.0, figur 2. Enkelte selskaber afviger; tallene her følger selskabets egne 24 timepriser.",
  url: "https://forsyningstilsynet.dk/Media/638224234224920640/bilag-til-principnotat-til-tarifmodel-30.pdf",
  verifiedOn: "2026-11-18",
};

export const SEASONS: Sourced<string> = {
  value: "Vinter: oktober–marts. Sommer: april–september.",
  label: "Sæsoner",
  source: "Forsyningstilsynet: Elnetvirksomhedernes tariffer for husholdninger (juni 2024)",
  url: "https://forsyningstilsynet.dk/Media/638536031032121805/Elnetvirksomhedernes%20tariffer%20for%20husholdninger.pdf",
  verifiedOn: "2026-11-18",
};

/** Weeks per season used for the yearly figure (26 winter + 26 summer weeks). A plain calendar assumption. */
export const WEEKS_PER_SEASON = 26;

export type Preset = {
  id: string;
  label: string;
  kwh: number;
  hours: number;
  perWeek: number;
  editableKwh: boolean;
  kwhSource: string;
  kwhUrl: string | null;
  verifiedOn: string;
  assumption: string;
};

// kWh per run. Each figure carries a source or is labelled as an assumption. perWeek is always an assumption
// (the user can change it). Runs are spread evenly over `hours` whole clock hours.
export const PRESETS: Preset[] = [
  {
    id: "elbil",
    label: "Opladning af elbil",
    kwh: 20,
    hours: 2,
    perWeek: 3,
    editableKwh: true,
    kwhSource: "Antagelse: 20 kWh pr. opladning (ret selv). 11 kW lader → ca. 2 timer.",
    kwhUrl: null,
    verifiedOn: "2026-11-18",
    assumption: "3 opladninger om ugen er en antagelse.",
  },
  {
    id: "opvask",
    label: "Opvaskemaskine",
    kwh: 1,
    hours: 2,
    perWeek: 5,
    editableKwh: false,
    kwhSource: "Antagelse",
    kwhUrl: null,
    verifiedOn: "2026-11-18",
    assumption: "5 vaske om ugen er en antagelse.",
  },
  {
    id: "vask-tor",
    label: "Vaskemaskine + tørretumbler",
    kwh: 2.5,
    hours: 3,
    perWeek: 3,
    editableKwh: false,
    kwhSource: "Antagelse",
    kwhUrl: null,
    verifiedOn: "2026-11-18",
    assumption: "3 vaske om ugen er en antagelse.",
  },
  {
    id: "varmepumpe",
    label: "Varmepumpe, 1 times drift",
    kwh: 2,
    hours: 1,
    perWeek: 7,
    editableKwh: false,
    kwhSource: "Antagelse",
    kwhUrl: null,
    verifiedOn: "2026-11-18",
    assumption: "Én times flytning om dagen er en antagelse. En varmepumpe kan ikke altid flyttes uden komforttab.",
  },
];

export const FOOTER_DISCLAIMER = "Uafhængigt værktøj. Ikke tilknyttet Energinet eller netselskaberne.";
export const ADDRESS_FINDER_URL = "https://elnet.dk/nettilslutning/find-netselskab";
