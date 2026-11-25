import type { MetadataRoute } from "next";
import { IS_REAL_DOMAIN, SITE_URL } from "@/lib/constants";

export const dynamic = "force-static";

// noindex everywhere until NEXT_PUBLIC_SITE_URL points at a real domain (not *.pages.dev).
export default function robots(): MetadataRoute.Robots {
  return IS_REAL_DOMAIN
    ? { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` }
    : { rules: { userAgent: "*", disallow: "/" } };
}
