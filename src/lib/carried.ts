import { useSyncExternalStore } from "react";

/**
 * The company the visitor (or their link) chose on the home page, carried by the site's own links (header, footer,
 * "Sådan regner vi", the method page's way back) so that leaving the home page does not cost the choice. In memory
 * only: gone on a reload or a new tab, never written to storage, a cookie or a request.
 *
 * `page`: named only by the company page the visitor is reading (a search landing), not chosen; a later company page
 * replaces it, a choice on the home page or a link that names a company does not give way to it.
 */
export type Carried = { slug: string; hash: string; page?: true } | null;

let current: Carried = null;
// The company the home page last showed as its preset (no choice made), so its own company page never makes it a choice.
let preset: string | null = null;
const listeners = new Set<() => void>();

export function setCarried(value: Carried | ((prev: Carried) => Carried)) {
  const next = typeof value === "function" ? value(current) : value;
  if (next?.slug === current?.slug && next?.hash === current?.hash && next?.page === current?.page) return;
  current = next;
  listeners.forEach((l) => l());
}

/** The home page shows `slug` as its preset (null once the visitor or their link names a company). */
export function notePreset(slug: string | null) {
  preset = slug;
}

/**
 * A company page names its own company for the site's links, so a visitor who searched "<company> nettarif" and landed
 * there keeps it on the way home, to the ranking and to the method page. Never over a company chosen in this tab, and
 * never the preset the home page showed ("Alle perioder for Radius Elnet" is not a choice).
 */
export function carryPage(slug: string) {
  if ((current && !current.page) || slug === preset) return;
  setCarried({ slug, hash: `#selskab=${slug}`, page: true });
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
