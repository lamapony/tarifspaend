// Every figure the site uses that is NOT in the fetched data lives here, with a source and the date it was checked.
// The method page (/metode) lists them. Prices themselves (nettarif, Energinet tariffs, elafgift) come from data/.

export type Sourced<T> = { value: T; label: string; source: string; url: string; verifiedOn: string };

/** Canonical origin. Set NEXT_PUBLIC_SITE_URL to the real domain; robots stays noindex until then. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://tarifspaend.pages.dev").replace(/\/$/, "");
export const IS_REAL_DOMAIN = !!process.env.NEXT_PUBLIC_SITE_URL && !/\.pages\.dev$/.test(new URL(SITE_URL).hostname);

export const MOMS_C: Sourced<number> = {
  value: 0.25,
  label: "Moms",
  source: "Den juridiske vejledning D.A.9, momsloven § 33: «Afgiften udgør 25 pct. af afgiftsgrundlaget.»",
  url: "https://info.skat.dk/data.aspx?oid=1921136",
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
  source: "Skattestyrelsen 1.1.2026: «Satsen er 0,8 øre pr. kWh svarende til 0,008 kr. pr. kWh fra 1. januar 2026 til 31. december 2027.» Samme sats i Den juridiske vejledning E.A.4.3.6.1.",
  url: "https://skat.dk/erhverv/afgifter-paa-varer-og-ydelser-punktafgifter/nyhedsbrev-afgifter/midlertidig-nedsaettelse-af-elafgiften-i-2026-og-2027",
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

export type Preset = {
  id: string;
  label: string;
  kwh: number;
  hours: number;
  perWeek: number;
  editableKwh: boolean;
  kwhSource: string;
  kwhUrl: string | null;
  kwhSourceName: string;
  verifiedOn: string;
  assumption: string;
};

// kWh per run. Each figure carries a source or is labelled as an assumption. perWeek is always an assumption
// (the user can change it). Runs are spread evenly over `hours` whole clock hours.
export const PRESETS: Preset[] = [
  {
    id: "elbil",
    label: "Elbil",
    kwh: 18,
    hours: 2,
    perWeek: 3,
    editableKwh: true,
    kwhSource: "18 kWh rækker til ca. 100 km, når bilen bruger 18 kWh pr. 100 km som i FDM's eksempel. Med en 11 kW-lader tager det 2 timer (antagelse).",
    kwhSourceName: "FDM",
    kwhUrl: "https://fdm.dk/vaerd-at-vide/ladeloesninger/hvad-koster-det-at-lade-en-elbil-op-hjemme",
    verifiedOn: "2026-11-18",
    assumption: "3 gange om ugen (ca. 300 km) er vores antagelse. Ret tallene ovenfor.",
  },
  {
    id: "opvask",
    label: "Opvask",
    kwh: 0.9,
    hours: 2,
    perWeek: 5,
    editableKwh: false,
    kwhSource: "0,9 kWh pr. opvask (energiklasse A++, 10 kuverter). Programmet varer 2 timer (antagelse).",
    kwhSourceName: "Bolius",
    kwhUrl: "https://www.bolius.dk/hvad-koster-det-at-bruge-en-opvaskemaskine-42601",
    verifiedOn: "2026-11-18",
    assumption: "5 opvaske om ugen er en antagelse.",
  },
  {
    id: "vask-tor",
    label: "Vask + tørring",
    kwh: 2.16,
    hours: 3,
    perWeek: 3,
    editableKwh: false,
    kwhSource: "0,46 kWh pr. vask (vaskemaskine i klasse A, Bolius) + 1,7 kWh pr. tørring (øvre ende for en varmepumpe-tørretumbler) = 2,16 kWh. 3 timer i alt (antagelse).",
    kwhSourceName: "Forbrugerrådet Tænk",
    kwhUrl: "https://taenk.dk/test/toerretumblere/hvilken-type-toerretumbler-skal-jeg-vaelge",
    verifiedOn: "2026-11-18",
    assumption: "3 vaske om ugen er en antagelse.",
  },
  {
    id: "varmepumpe",
    label: "Varmepumpe",
    kwh: 1,
    hours: 1,
    perWeek: 7,
    editableKwh: false,
    kwhSource: "1 kWh el i én vintertime er en antagelse. Til sammenligning regner Bolius med 5.485 kWh om året for en luft-til-vand-varmepumpe i et hus på 130 m², i gennemsnit 0,63 kWh i timen over året.",
    kwhSourceName: "Bolius",
    kwhUrl: "https://www.bolius.dk/det-koster-de-forskellige-opvarmningsformer-887",
    verifiedOn: "2026-11-18",
    assumption: "Én times flytning om dagen er en antagelse. En varmepumpe kan ikke altid flyttes uden at det bliver koldere.",
  },
];

/**
 * Charging power behind the Elbil preset's hours (the preset text names "en 11 kW-lader"; antagelse, not a measured
 * figure). A typed kWh charges over ceil(kWh / 11) whole hours, never fewer than the preset's own hours.
 */
export const CHARGER_KW = 11;

/** Company shown before a choice: Radius Elnet, the largest company by metering points in the kommune data. */
export const DEFAULT_COMPANY = "791";

export const FOOTER_DISCLAIMER = "Uafhængigt værktøj. Ikke tilknyttet Energinet eller netselskaberne.";
export const ADDRESS_FINDER_URL = "https://elnet.dk/nettilslutning/find-netselskab";

/**
 * Funnel 2026-11-24 (5): the ranking and the company page say "den 2. dyreste", and a reader's next question is "can I
 * switch to number 1?". No: the grid company is the one that owns the cables at the home. Said once, with its source,
 * next to the one thing the reader can change (when the power is used).
 */
export const GRID_FIXED: Sourced<string> = {
  value: "Du kan ikke selv vælge netselskab: der er kun ét, som ejer kablerne ved din bolig.",
  label: "Netselskabet",
  source:
    "Konkurrence- og Forbrugerstyrelsen, forbrug.dk: «Som forbruger kan du frit vælge elselskab, men du kan ikke selv vælge et netselskab. Der er kun ét netselskab, som ejer kablerne ved din bolig.»",
  url: "https://forbrug.dk/emner/bolig-og-byggeri/el",
  verifiedOn: "2026-11-24",
};
