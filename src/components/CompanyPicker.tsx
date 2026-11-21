"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Company } from "@/lib/types";

// One spelling for both sides of the match: "Øst", "oest" and "ost" meet, as do "Læsø" and "laeso", "Å" and "aa".
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/oe/g, "o")
    .replace(/aa/g, "a")
    .replace(/\s+/g, " ");

/** Accessible combobox (ARIA 1.2 pattern): type to filter, arrows to move, Enter to pick. */
export function CompanyPicker({
  companies,
  value,
  onChange,
  describedBy,
}: {
  companies: Company[];
  value: Company;
  onChange: (c: Company) => void;
  /** Id of a visible line about the box (the preset note), read with the search hint. */
  describedBy?: string;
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
    // Every word must match somewhere in the name, the URL name or the number ("trefor øst", "radius 791").
    const words = q.split(" ");
    return sorted.filter((c) => {
      const hay = `${norm(c.name)} ${c.slug.replace(/-/g, " ")} ${c.number}`;
      return words.every((w) => hay.includes(w));
    });
  }, [query, sorted, value.name]);
  // Opening without a search starts on the company already chosen, so Enter keeps it.
  const startAt = () => Math.max(0, sorted.findIndex((c) => c.number === value.number));

  // The highlighted option stays in sight while the arrows move it.
  useEffect(() => {
    if (!open) return;
    const c = matches[active];
    if (c) document.getElementById(`${id}-opt-${c.number}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, matches, id]);

  const pick = (c: Company) => {
    onChange(c);
    setQuery(null);
    setOpen(false);
    // Typing next replaces the name instead of adding to it.
    requestAnimationFrame(() => {
      if (document.activeElement === inputRef.current) inputRef.current?.select();
    });
  };
  const searching = query !== null && query !== value.name && query.trim() !== "";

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
        aria-activedescendant={open && matches[active] ? `${id}-opt-${matches[active].number}` : undefined}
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
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && matches[active]) {
            e.preventDefault();
            pick(matches[active]);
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
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Netselskaber"
          // Scrollable lists are tab stops in Chromium; this one is driven from the input (aria-activedescendant).
          tabIndex={-1}
          className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-[10px] border border-border bg-surface py-1"
        >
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
        </ul>
      )}
      {/* Outside the listbox (only options belong in it), and announced: the no-match line and the number of matches. */}
      <p role="status" className={open && searching && matches.length === 0 ? "absolute z-20 mt-1 w-full rounded-[10px] border border-border bg-surface px-3 py-3 text-[1rem] text-muted" : "sr-only"}>
        {open && searching ? (matches.length === 0 ? `Intet netselskab matcher «${text}»` : `${matches.length} ${matches.length === 1 ? "netselskab matcher" : "netselskaber matcher"}`) : ""}
      </p>
    </div>
  );
}
