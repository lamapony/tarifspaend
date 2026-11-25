"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LIST_PATH, guessCompanies, typedFromPath } from "@/lib/guess";
import { OUTLINE_BUTTON } from "@/lib/ui";

type Guessable = { slug: string; name: string; number: string };

/**
 * On the 404: the company pages the visitor most likely meant, guessed in the browser from the address they typed (no
 * request leaves the page). Equally close pages are all offered ("trefor" names both TREFOR companies). Nothing is
 * shown when no slug is reasonably close. The company folder with no company in it ("/netselskab") offers the ranking,
 * which lists every company, and no company (LIST_PATH).
 *
 * The static HTML holds the row and one link per company, all hidden; GUESS_SCRIPT (placed right after this on the 404)
 * shows the guessed ones before the first paint, so the row is not inserted above the links after mount. The state
 * below makes the same choice after mount (and on a client-side move, which runs no inline script).
 */
export function GuessCompany({ companies }: { companies: Guessable[] }) {
  const [guesses, setGuesses] = useState<Set<string>>(() => new Set());
  const [list, setList] = useState(false);
  useEffect(() => {
    const path = window.location.pathname;
    const toList = LIST_PATH.test(path);
    setList(toList);
    setGuesses(toList ? new Set() : new Set(guessCompanies(typedFromPath(path), companies).map((c) => c.slug)));
  }, [companies]);
  return (
    // `hidden` may already be lifted by GUESS_SCRIPT when React hydrates: same choice, so the DOM is left as it is.
    <p
      className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[1rem]"
      data-testid="guess"
      data-guess-row
      hidden={guesses.size === 0 && !list}
      suppressHydrationWarning
    >
      Mente du{" "}
      <Link href="/netselskaber" className={OUTLINE_BUTTON} data-guess-list hidden={!list} suppressHydrationWarning>
        Alle netselskaber
      </Link>
      {companies.map((c) => (
        <Link
          key={c.slug}
          href={`/netselskab/${c.slug}`}
          className={OUTLINE_BUTTON}
          data-guess-slug={c.slug}
          data-guess-number={c.number}
          hidden={!guesses.has(c.slug)}
          suppressHydrationWarning
        >
          {c.name}
        </Link>
      ))}
    </p>
  );
}
