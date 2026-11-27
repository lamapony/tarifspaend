import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { data } from "@/lib/data";
import { kommuneSlug } from "@/lib/meters";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = data.asOf;
  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/netselskaber`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/metode`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    ...data.companies.map((c) => ({ url: `${SITE_URL}/netselskab/${c.slug}`, lastModified, changeFrequency: "weekly" as const, priority: 0.6 })),
    // Funnel 2026-11-27 (a): one page per kommune, for a searcher who knows their kommune but not their company.
    ...data.kommuner.list.map((k) => ({ url: `${SITE_URL}/kommune/${kommuneSlug(k.name)}`, lastModified, changeFrequency: "monthly" as const, priority: 0.5 })),
  ];
}
