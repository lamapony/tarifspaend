// Shape of public/data/app.json (written by scripts/build-client-data.mjs).

export type Zone = "DK1" | "DK2";

export type PriceRow = {
  code: string;
  note: string | null;
  validFrom: string; // YYYY-MM-DD inclusive
  validTo: string | null; // YYYY-MM-DD exclusive, null = open
  prices: (number | null)[]; // Price1..Price24, DKK/kWh excl. moms, as published
};

export type SourceRef = {
  publisher: string;
  dataset: string;
  url: string;
  period: string;
  fetchedAt: string;
  lastDataUpdate: string | null;
};

export type HourStat = { hour: number; avg: number | null; min: number | null; max: number | null; days: number };

export type Company = {
  number: string;
  name: string;
  slug: string;
  zone: Zone;
  /** null when no price list matched the company name (the company then carries an issue). */
  gln: string | null;
  /** The period (one row) a manual price-sheet check certifies; null if none, or if DataHub has re-priced it since. */
  checked: { code: string; validFrom: string; validTo: string | null } | null;
  crosscheck: { url: string | null; checkedOn: string | null; result: string | null } | null;
  codes: string[];
  issues: string[];
  rows: PriceRow[];
  extras: PriceRow[];
};

export type ManifestEntry = {
  id: string;
  publisher: string;
  dataset: string;
  title: string;
  url: string;
  licence: string;
  licenceUrl: string;
  fetchedAt: string;
  lastDataUpdate: string | null;
  period: string;
  rows: number;
  kept: number;
};

export type AppData = {
  asOf: string;
  sample: boolean;
  licence: { name: string; url: string; attribution: string };
  sources: Record<"pricelist" | "spot" | "companies" | "kommuner" | "kommunenavne" | "bynavne", SourceRef>;
  manifest: ManifestEntry[];
  spot: { from: string; to: string; unit: string; zones: Record<Zone, HourStat[]> };
  energinet: { transmission: PriceRow[]; system: PriceRow[]; elafgift: PriceRow[] };
  companies: Company[];
  kommuner: { month: string; list: { code: string; name: string; companies: { number: string; mps: number }[] }[] };
};
