import { useSyncExternalStore } from "react";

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
