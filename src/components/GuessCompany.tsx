"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { guessCompanies } from "@/lib/guess";
import { OUTLINE_BUTTON } from "@/lib/ui";

type Guessable = { slug: string; name: string; number: string };

/**
 * On the 404: the company pages the visitor most likely meant, guessed in the browser from the address they typed (no
 * request leaves the page). Equally close pages are all offered ("trefor" names both TREFOR companies). Nothing is
 * shown when no slug is reasonably close.
 */
export function GuessCompany({ companies }: { companies: Guessable[] }) {
  const [guesses, setGuesses] = useState<Guessable[]>([]);
  useEffect(() => {
    let last = window.location.pathname.replace(/\/+$/, "").split("/").pop() ?? "";
    try {
      last = decodeURIComponent(last);
    } catch {
      // A malformed escape is left as typed.
    }
    setGuesses(guessCompanies(last, companies));
  }, [companies]);
  if (guesses.length === 0) return null;
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[1rem]" data-testid="guess">
      Mente du{" "}
      {guesses.map((g) => (
        <Link key={g.slug} href={`/netselskab/${g.slug}`} className={OUTLINE_BUTTON}>
          {g.name}
        </Link>
      ))}
    </p>
  );
}
