import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * The company the visitor (or their link) chose on the home page, carried by the site's own links (header, footer,
 * "Sådan regner vi", the method page's way back) so that leaving the home page does not cost the choice. In memory
 * only: gone on a reload or a new tab, never written to storage, a cookie or a request.
 */
export type Carried = { slug: string; hash: string } | null;

let current: Carried = null;
const listeners = new Set<() => void>();

export function setCarried(value: Carried | ((prev: Carried) => Carried)) {
  const next = typeof value === "function" ? value(current) : value;
  if (next?.slug === current?.slug && next?.hash === current?.hash) return;
  current = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Null on the server and in the static HTML, so links without JavaScript stay the plain ones. */
export const useCarried = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );

/**
 * The company a page outside the home page is about: the ranking's row hash first, then `?selskab=` (an in-page link
 * like #krydstjek leaves the query), then the one carried in this tab. Null in the static HTML and when none of `list`
 * matches. A company named by the address is carried from then on, so the header on that page carries it too.
 */
export function useNamedCompany<T extends { slug: string }>(list: T[]): T | null {
  const carried = useCarried();
  const [named, setNamed] = useState<T | null>(null);
  useEffect(() => {
    const read = () => {
      // Slugs are ASCII.
      const find = (slug?: string | null) => list.find((x) => x.slug === slug?.toLowerCase());
      const c = find(window.location.hash.slice(1)) ?? find(new URLSearchParams(window.location.search).get("selskab")) ?? null;
      setNamed(c);
      // A season chosen on the home page stays with its company.
      if (c) setCarried((prev) => (prev?.slug === c.slug ? prev : { slug: c.slug, hash: `#selskab=${c.slug}` }));
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [list]);
  return named ?? list.find((x) => x.slug === carried?.slug) ?? null;
}
