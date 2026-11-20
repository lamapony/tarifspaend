import type { Metadata } from "next";

/** The social card shared by every page (approved mark, scripts/make-og.mjs). */
export const OG_IMAGE = { url: "/og.png", width: 1200, height: 630, alt: "Tarifspænd: nettarif time for time" };

/**
 * Title, description, canonical and a matching OG/Twitter card for one page. Next replaces (does not merge) the
 * layout's openGraph when a page sets its own, so every page goes through here and a shared link shows that page's
 * own title, description and URL instead of the home page's.
 */
export function pageMeta({ title, description, path, socialTitle }: { title: string; description: string; path: string; socialTitle?: string }): Metadata {
  const t = socialTitle ?? title.replace(/ \| Tarifspænd$/, "");
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", locale: "da_DK", siteName: "Tarifspænd", url: path, title: t, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: t, description, images: [OG_IMAGE.url] },
  };
}
