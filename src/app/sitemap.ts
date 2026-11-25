import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";
import { data } from "@/lib/data";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = data.asOf;
  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/netselskaber`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/metode`, lastModified, changeFrequency: "monthly", priority: 0.4 },
    ...data.companies.map((c) => ({ url: `${SITE_URL}/netselskab/${c.slug}`, lastModified, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
