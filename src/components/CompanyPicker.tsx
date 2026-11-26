"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { boxGuesses, placeGuesses } from "@/lib/guess";
import { addressTown, matchesPlace, norm, searchCompanies, townIndex, townPlaces, type TownIndex } from "@/lib/search";
import type { Company } from "@/lib/types";

/** A kommune the box can hand over to the kommune helper ("Aarhus" names no company, but people type their town). */
export type Place = { code: string; name: string };
const MAX_PLACES = 3;

// Funnel 2026-11-26 (c): most towns are not kommune names (Hinnerup is in Favrskov, Nykøbing F in Guldborgsund), and a
// typed town matched nothing and was told "Netselskabet er ikke det selskab, du køber strøm af". Danmarks Statistik's BY1
// town list (public/data/towns.json, from data/byer.json) is fetched from the site itself once a search could be a town,
// never on load; nothing typed is sent. A failed fetch only leaves the box as before.
let townsLoad: Promise<TownIndex> | null = null;
const loadTowns = () =>
  (townsLoad ??= fetch("/data/towns.json")
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string[]>>) : {}))
    .then(townIndex)
    .catch(() => new Map()));

/** Accessible combobox (ARIA 1.2 pattern): type to filter, arrows to move, Enter to pick. */
export function CompanyPicker({
  companies,
  value,
  onChange,
  describedBy,
  places = [],
  onPlace,
  onHelp,
}: {
  companies: Company[];
  value: Company;
  onChange: (c: Company) => void;
  /** Id of a visible line about the box (the preset note), read with the search hint. */
  describedBy?: string;
  /** Kommuner offered after the company matches when the search starts a kommune's name. */
  places?: Place[];
  onPlace?: (code: string) => void;
  /** Opens the "Ved du ikke" helper; offered as the one option when a search matches nothing. */
  onHelp?: () => void;
}) {
  const id = useId();
  // What the user is typing; null = not editing, so the box shows the selected company (also after a hash link or a
  // choice made elsewhere, e.g. the kommune helper).
  const [query, setQuery] = useState<string | null>(null);
  const text = query ?? value.name;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // The delayed close after blur. Cancelled when focus comes back, so a stale timer never wipes a new search.
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelBlur = () => {
    if (blurTimer.current !== null) clearTimeout(blurTimer.current);
    blurTimer.current = null;
  };
  useEffect(() => cancelBlur, []);
  const sorted = useMemo(() => [...companies].sort((a, b) => a.name.localeCompare(b.name, "da")), [companies]);
  const matches = useMemo(() => {
    const q = norm((query ?? "").trim());
    if (!q || query === value.name) return sorted;
    // Every word must match somewhere in the name, the URL name or the number ("trefor øst", "radius 791"), with
    // "El-net", "Elnet" and "El Net" as one spelling; if nothing matches as typed, generic words like "elnet", "net"
    // and "netselskab" are ignored ("N1 elnet", "Cerius elnet", "Radius netselskab").
    return searchCompanies(query ?? "", sorted);
  }, [query, sorted, value.name]);
  // A visitor who does not know the company types the town (in the November 2026 data, 97 of 98 kommune names match no
  // company name). From three letters, kommuner whose name words start with every typed word follow the companies, as a
  // way into the kommune helper; the postal form of the town ("Aarhus C", "Kgs. Lyngby") counts (`matchesPlace`).
  const placeSearch = !!onPlace && norm((query ?? "").trim()).replace(/ /g, "").length >= 3 && query !== value.name;
  const [towns, setTowns] = useState<TownIndex | null>(null);
  useEffect(() => {
    if (!placeSearch || towns) return;
    let live = true;
    loadTowns().then((t) => live && setTowns(t));
    return () => {
      live = false;
    };
  }, [placeSearch, towns]);
  const placeMatches = useMemo((): (Place & { town?: string })[] => {
    if (!placeSearch) return [];
    const byName = places.filter((k) => matchesPlace(query ?? "", k.name)).slice(0, MAX_PLACES);
    if (byName.length > 0 || !towns) return byName;
    // Only when no kommune name matches: a town's whole name gives its kommune, once per kommune (`townPlaces`).
    return townPlaces(query ?? "", towns)
      .flatMap(({ code, town }) => {
        const k = places.find((p) => p.code === code);
        return k ? [{ ...k, town }] : [];
      })
      .slice(0, MAX_PLACES);
  }, [query, places, placeSearch, towns]);
  const searching = query !== null && query !== value.name && query.trim() !== "";
  // A search that finds nothing ("Norlys", "8000") gets one option: the helper (kommune list, address finder). The
  // no-match line used to point to it ("Se hjælpen under feltet") while covering it, and leaving the box wiped the search.
  const help = !!onHelp && searching && matches.length + placeMatches.length === 0;
  // A misspelt company ("Radus", "Cerus") was told it was the supplier's name. With nothing matched, the companies the
  // first typed word most likely meant are offered above the helper, the same near-miss rule as the 404 and a link's
  // "Mente du"; they are options to tap, never chosen for the visitor.
  const guesses = useMemo(() => (help ? boxGuesses(query ?? "", companies) : []), [help, query, companies]);
  // A misspelt town ("Fredriksberg", "Københaven") was told the same. The kommuner it most likely meant follow the company
  // guesses, as the way into the kommune helper a correctly spelt town gets (`placeGuesses`: one dropped, added or swapped
  // letter, never for an address).
  const placeHits = useMemo(() => (help && placeSearch ? placeGuesses(query ?? "", places) : []), [help, placeSearch, query, places]);
  // Index of the helper option, after every guess.
  const helpAt = guesses.length + placeHits.length;
  const total = help ? helpAt + 1 : matches.length + placeMatches.length;
  const optId = (i: number) =>
    help
      ? i < guesses.length
        ? `${id}-guess-${guesses[i].number}`
        : i < helpAt
          ? `${id}-kguess-${placeHits[i - guesses.length].code}`
          : `${id}-help`
      : i < matches.length
        ? `${id}-opt-${matches[i].number}`
        : `${id}-kom-${placeMatches[i - matches.length]?.code}`;
  const activeId = open && active < total ? optId(active) : undefined;
  // Opening without a search starts on the company already chosen, so Enter keeps it.
  const startAt = () => Math.max(0, sorted.findIndex((c) => c.number === value.number));

  // The highlighted option stays in sight while the arrows move it.
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  const pick = (c: Company) => {
    onChange(c);
    setQuery(null);
    setOpen(false);
    // Typing next replaces the name instead of adding to it.
    requestAnimationFrame(() => {
      if (document.activeElement === inputRef.current) inputRef.current?.select();
    });
  };
  const pickPlace = (k: Place) => {
    setQuery(null);
    setOpen(false);
    onPlace?.(k.code);
  };
  const openHelp = () => {
    setQuery(null);
    setOpen(false);
    onHelp?.();
  };
  // Enter or a tap on the option at index i.
  const choose = (i: number) => {
    if (help) {
      if (i < guesses.length) pick(guesses[i]);
      else if (i < helpAt) pickPlace(placeHits[i - guesses.length]);
      else openHelp();
    } else if (i < matches.length) pick(matches[i]);
    else if (placeMatches[i - matches.length]) pickPlace(placeMatches[i - matches.length]);
  };
  // What a search that matches nothing most likely was: a postcode, an address whose postal town is not a kommune name
  // ("2900 Hellerup" is in Gentofte), or the name of the company that sends the bill.
  const typed = (query ?? "").trim();
  const town = addressTown(typed);
  const noMatch = `Intet netselskab${placeSearch ? " eller kommune" : ""} matcher «${text}».${
    !onHelp || helpAt > 0
      ? ""
      : /^\d{4}$/.test(typed)
        ? " Postnummeret afgør ikke netselskabet."
        : town && placeSearch
          ? ` Postbyen «${town}» er ikke navnet på en kommune.`
          : /\p{L}{3}/u.test(typed)
            ? " Netselskabet er ikke det selskab, du køber strøm af. Det afhænger af, hvor du bor."
            : ""
  }`;
  const listProps = {
    id: `${id}-list`,
    role: "listbox",
    "aria-label": "Netselskaber",
    // Scrollable lists are tab stops in Chromium; this one is driven from the input (aria-activedescendant).
    tabIndex: -1,
  } as const;

  return (
    <div className="relative">
      <label htmlFor={`${id}-input`} className="block text-[1rem] font-semibold">
        Dit netselskab
      </label>
      {/* Read to screen readers with the box; on screen the chevron and the open list say it (v2-r2: one phone line won). */}
      <p id={`${id}-hint`} className="sr-only">
        Skriv navnet eller nummeret for at søge blandt alle {companies.length}.
      </p>
      <input
        ref={inputRef}
        id={`${id}-input`}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-describedby={describedBy ? `${id}-hint ${describedBy}` : `${id}-hint`}
        aria-activedescendant={activeId}
        autoComplete="off"
        className="mt-2 block h-12 w-full rounded-[10px] border border-border bg-surface pl-3 pr-10 text-[1rem] text-foreground"
        value={text}
        onFocus={(e) => {
          // Tabbing through does not throw the list over the answer; a click, typing or ↓ opens it.
          cancelBlur();
          e.currentTarget.select();
        }}
        onClick={() => {
          if (!open) {
            setOpen(true);
            setActive(startAt());
          }
        }}
        onChange={(e) => {
          cancelBlur();
          setQuery(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onBlur={() => {
          cancelBlur();
          blurTimer.current = setTimeout(() => {
            blurTimer.current = null;
            setOpen(false);
            setQuery(null); // an unfinished search never leaves a different name in the box than the one shown below
          }, 150);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!open) {
              setOpen(true);
              setActive(searching ? 0 : startAt());
              return;
            }
            setActive((a) => Math.min(a + 1, total - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && active < total) {
            e.preventDefault();
            choose(active);
          } else if (e.key === "Escape") {
            setOpen(false);
            setQuery(null);
          }
        }}
      />
      {/* A quiet chevron: the box opens a searchable list, it is not a filled-in text field. */}
      <svg aria-hidden="true" viewBox="0 0 16 16" className="pointer-events-none absolute right-3 bottom-4 size-4 text-muted" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M4 6l4 4 4-4" />
      </svg>
      {open && help && (
        // The no-match line (read out by the status line below, so hidden here) and the helper as the one option.
        <div className="absolute z-20 mt-1 w-full rounded-[10px] border border-border bg-surface" data-testid="no-match">
          <p aria-hidden="true" className="px-3 pt-3 text-[1rem] text-muted">
            {noMatch}
            {helpAt > 0 && " Mente du:"}
          </p>
          <ul {...listProps} className="py-1">
            {guesses.map((c, i) => (
              <li
                key={c.number}
                id={`${id}-guess-${c.number}`}
                role="option"
                aria-selected={false}
                data-guess={c.slug}
                data-active={i === active || undefined}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-[1rem] ${i === active ? "bg-accent-soft" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(c);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <span>{c.name}</span>
                <span className="text-[0.875rem] text-muted">{c.zone}</span>
              </li>
            ))}
            {placeHits.map((k, j) => {
              const i = guesses.length + j;
              return (
                <li
                  key={k.code}
                  id={`${id}-kguess-${k.code}`}
                  role="option"
                  aria-selected={false}
                  data-place-guess={k.code}
                  data-active={i === active || undefined}
                  className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-[1rem] ${j === 0 && guesses.length > 0 ? "border-t border-border" : ""} ${i === active ? "bg-accent-soft" : ""}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickPlace(k);
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  <span>Netselskaber i {k.name}</span>
                  <span className="text-[0.875rem] text-muted">Kommune</span>
                </li>
              );
            })}
            <li
              id={`${id}-help`}
              role="option"
              aria-selected={false}
              data-active={active === helpAt || undefined}
              className={`flex min-h-11 cursor-pointer items-center px-3 text-[1rem] text-accent ${helpAt > 0 ? "border-t border-border" : ""} ${active === helpAt ? "bg-accent-soft" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                openHelp();
              }}
              onMouseEnter={() => setActive(helpAt)}
            >
              Find dit netselskab ud fra kommune eller adresse
            </li>
          </ul>
        </div>
      )}
      {open && !help && (
        <ul {...listProps} className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-[10px] border border-border bg-surface py-1">
          {matches.map((c, i) => (
            <li
              key={c.number}
              id={`${id}-opt-${c.number}`}
              role="option"
              aria-selected={c.number === value.number}
              data-active={i === active || undefined}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-[1rem] ${i === active ? "bg-accent-soft" : ""} ${c.number === value.number ? "font-semibold" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(c);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span>{c.name}</span>
              <span className="text-[0.875rem] text-muted">{c.zone}</span>
            </li>
          ))}
          {/* After the companies, with a hairline: a kommune is not a company, it opens the helper with its list. */}
          {placeMatches.map((k, j) => {
            const i = matches.length + j;
            return (
              <li
                key={k.code}
                id={`${id}-kom-${k.code}`}
                role="option"
                aria-selected={false}
                data-active={i === active || undefined}
                data-place={k.code}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-[1rem] ${j === 0 && matches.length > 0 ? "border-t border-border" : ""} ${i === active ? "bg-accent-soft" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickPlace(k);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <span className={k.town ? "py-1" : undefined}>
                  Netselskaber i {k.name}
                  {/* The town the visitor typed, so a namesake elsewhere ("Viby" is in Roskilde) is easy to turn down. */}
                  {k.town && (
                    <span className="block text-[0.875rem] text-muted" data-town={k.town}>
                      {k.town} er en by i kommunen
                    </span>
                  )}
                </span>
                <span className="text-[0.875rem] text-muted">Kommune</span>
              </li>
            );
          })}
        </ul>
      )}
      {/* Outside the listbox (only options belong in it), and announced: the no-match line and the number of matches. */}
      <p role="status" className={open && searching && total === 0 ? "absolute z-20 mt-1 w-full rounded-[10px] border border-border bg-surface px-3 py-3 text-[1rem] text-muted" : "sr-only"}>
        {open && searching
          ? help
            ? helpAt > 0
              ? `${noMatch} Mente du ${[...guesses.map((c) => c.name), ...placeHits.map((k) => `netselskaberne i ${k.name}`)].join(" eller ")}? Vælg med pilene og Enter, eller find dit netselskab ud fra kommune eller adresse.`
              : `${noMatch} Tryk Enter for at finde dit netselskab ud fra kommune eller adresse.`
            : total === 0
              ? noMatch
              : `${matches.length} ${matches.length === 1 ? "netselskab matcher" : "netselskaber matcher"}${
                placeMatches.length > 0 ? `, ${placeMatches.length} ${placeMatches.length === 1 ? "kommune" : "kommuner"}` : ""
              }`
          : ""}
      </p>
    </div>
  );
}
