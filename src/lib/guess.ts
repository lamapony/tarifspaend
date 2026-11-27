import { addressTown, placeWords, townWords } from "@/lib/search";

/** Edit distance (insert, delete, replace), for matching a mistyped company address against the real ones. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

export const MAX_GUESSES = 3;

/**
 * The company pages a mistyped address or link most likely meant (the 404, an unknown `#selskab=` link). Every company
 * as close as the closest is returned, so "trefor" offers both TREFOR El-net and TREFOR El-net Øst instead of silently
 * preferring one. Nothing when the typed name is too short, nothing is reasonably close, or more than three tie.
 */
export function guessCompanies<C extends { slug: string; number: string }>(raw: string, companies: C[]): C[] {
  const typed = raw
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .replace(/[^a-z0-9-]/g, "");
  if (typed.length < 2) return [];
  const typedFirst = typed.split("-")[0];
  if (typed.length === 2) {
    // Only an exact first slug word ("n1" -> n1-016, n1-131, n1-344; 833,383 of 3,652,249 meters, 22.8 %), never a
    // prefix or fuzzy edit: "ra", "ce", "ok", "se" and two-digit numbers still guess nothing.
    const exact = companies.filter((c) => c.slug.split("-")[0] === typed);
    return exact.length > MAX_GUESSES ? [] : exact;
  }
  const scored = companies.map((c) => {
    const first = c.slug.split("-")[0];
    // A typed prefix ("radius") or the netselskab number ("791") counts as a match of the page. The first word is
    // compared on its own too, so "cerius-elnet" means Cerius, not Radius (whose full slug is fewer edits away).
    // An exact two-character first word ("n1" in "n1-elnet", "n1-net", "n1-el-net") scores 1.5: closer than a
    // 2-edit look-alike ("n1-net" -> noe-net / l-net), while a 1-edit slug typo ("n1-16" -> n1-016, "n1-132" ->
    // n1-131) still prefers its own company.
    const firstDist =
      typedFirst.length >= 3
        ? distance(typedFirst, first) + 1
        : typedFirst.length === 2 && typedFirst === first
          ? 1.5
          : Infinity;
    return {
      c,
      d:
        c.slug.startsWith(typed) || c.number === typed
          ? 0
          : Math.min(distance(typed, c.slug), distance(typed, first) + 1, firstDist),
    };
  });
  const best = Math.min(...scored.map((s) => s.d));
  if (best > Math.max(2, Math.floor(typed.length / 3))) return [];
  const ties = scored.filter((s) => s.d === best).map((s) => s.c);
  // More equally close pages than we can offer is no guess at all.
  return ties.length > MAX_GUESSES ? [] : ties;
}

/**
 * The companies a search typed in the company box most likely meant when it matched nothing ("Radus", "Cerus", "trefr"),
 * so a misspelt grid company is offered instead of being told it is the supplier. Only the first typed word is guessed
 * on: with the generic "Elnet" after it, "Aarhus Elnet" and "Norlys Elnet" (no current grid company) came closest to
 * Radius Elnet and Vores Elnet. An address or a number guesses nothing, and a supplier name ("Norlys") is not close.
 */
export function boxGuesses<C extends { slug: string; number: string }>(query: string, companies: C[]): C[] {
  const typed = query.trim();
  if (addressTown(typed) !== null) return [];
  const first = typed.split(/[\s,]+/)[0];
  return /^\d+$/.test(first) ? [] : guessCompanies(first, companies);
}

/**
 * Edits from a misspelt town name to a kommune name: a dropped letter ("Næsved"), an extra one ("Odensee") or two swapped
 * neighbours ("Rosklide") count as one; a replaced letter counts as two, because that is how real postal towns differ
 * from a kommune's name (Hørning and Herning, Tistrup and Taastrup, Kastrup and Taastrup).
 */
function townDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 2));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * The kommuner a town typed in the company box most likely meant when nothing matched ("Fredriksberg", "Københaven",
 * "Næsved", "Rosklide"), so a misspelt town opens the kommune helper instead of being told it is the supplier. The typed
 * town (district letters skipped, `townWords`) is compared with the whole kommune name and with each name word of four
 * letters or more ("Lyngbye" means Lyngby-Taarbæk). Only one dropped, added or swapped letter is allowed (`townDistance`),
 * and the first letter must agree: with two edits, a replaced letter or any first letter, real postal towns were offered
 * the wrong kommune (Hellerup gave Ballerup, Hørning gave Herning, Hornbæk gave Holbæk). An address guesses nothing: its postal town
 * is spelt from the letter and often names no kommune ("Postbyen «Hellerup» er ikke navnet på en kommune"). Shorter than
 * four letters, nothing that close, or more than three equally close kommuner is no guess. The guess is an option to
 * tap, never chosen for the visitor.
 */
export function placeGuesses<P extends { name: string }>(query: string, places: P[]): P[] {
  if (addressTown(query) !== null) return [];
  const typed = townWords(query).join("");
  if (typed.length < 4 || /\d/.test(typed)) return [];
  const scored = places.map((p) => {
    const own = placeWords(p.name);
    const parts = own.length > 1 ? own.filter((w) => w.length >= 4) : [];
    const d = Math.min(
      ...[own.join(""), ...parts].map((w) => (w[0] === typed[0] ? townDistance(typed, w) : Infinity)),
    );
    return { p, d };
  });
  const best = Math.min(...scored.map((s) => s.d));
  if (best > 1) return [];
  const ties = scored.filter((s) => s.d === best).map((s) => s.p);
  return ties.length > MAX_GUESSES ? [] : ties;
}

/** The last path segment of a 404 address, decoded, as the visitor typed it ("/netselskab/radius-elnt/" → "radius-elnt"). */
export function typedFromPath(pathname: string): string {
  let last = pathname.replace(/\/+$/, "").split("/").pop() ?? "";
  try {
    last = decodeURIComponent(last);
  } catch {
    // A malformed escape is left as typed.
  }
  return last;
}

/**
 * The company pages' own folder with no company in it ("/netselskab", "/netselskab/", "/netselskaber/"): a visitor who cut
 * a company address short to go up one level, or typed the folder. They want the list of companies, and the plain guess
 * named the one company whose slug starts with "netselskab" (Netselskabet Elværk A/S) as the page they meant. The 404
 * offers the ranking instead, and no company. Also read by GUESS_SCRIPT (as its source), so both test the same paths.
 */
export const LIST_PATH = /^\/netselskab(?:er)?\/*$/i;

/**
 * Funnel 2026-11-27 (c): a kommune page address ("/kommune/<navn>", 2026-11-27 (a)) as people write it. The pages use
 * æ -> ae, ø -> oe, å -> aa ("/kommune/koebenhavn"), but 25 of the 98 names are just as often written with o and a
 * ("kobenhavn", "hoje-taastrup", "ringkobing-skjern"), with the Danish letters ("københavn"), in capitals ("Aarhus") or
 * with "kommune" after the name ("aarhus-kommune"). Each landed on the 404 with no guess or with a wrong company ("Mente
 * du NOE Net" for Høje-Taastrup, Cerius and Radius for "aarhus-kommune"). Under the kommune folder the 404 now offers the
 * kommune page and never a company.
 */
export const KOMMUNE_PATH = /^\/kommuner?\/+[^/]+\/*$/i;

/**
 * The comparison key of a kommune name or a typed address word: lower case, the Danish letters as their usual ASCII pairs,
 * a trailing "kommune" / "regionskommune" dropped, then aa, ae and oe read as a, a and o and hyphens removed, so the
 * page spelling ("hoeje-taastrup") and the plain one ("hoje-taastrup", "Høje Taastrup") meet. Unique over the 98 names
 * (unit test). Also read by GUESS_SCRIPT, which repeats it.
 */
export function kommuneKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-(?:regions)?kommune$/, "")
    .replace(/aa/g, "a")
    .replace(/ae/g, "a")
    .replace(/oe/g, "o")
    .replace(/-/g, "");
}

/** A kommune's keys: its whole name, then each part of a hyphenated name of four letters or more ("Lyngby", "Ringkøbing"). */
export function kommuneKeys(name: string): string[] {
  const parts = name.split(/[-\s]+/);
  const own = parts.length > 1 ? parts.map(kommuneKey).filter((p) => p.length >= 4) : [];
  return [kommuneKey(name), ...own];
}

/**
 * True when `a` and `b` differ by one dropped or added letter, or two swapped neighbours. A replaced letter does not count:
 * that is how real towns differ from a kommune's name (Hørning and Herning), the same rule as `placeGuesses`.
 */
export function oneOff(a: string, b: string): boolean {
  if (a.length === b.length) {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return i < a.length - 1 && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  if (l.length - s.length !== 1) return false;
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
}

/**
 * The kommune pages a 404 address under the kommune folder most likely meant. An exact key (whole name or a part) wins;
 * else one dropped, added or swapped letter with the same first letter ("koebenhavns-kommune", "kobnhavn", "odense-c"),
 * from four letters. More than three equally close kommuner is no guess, as for companies.
 */
export function guessKommuner<K extends { keys: string[] }>(raw: string, kommuner: K[]): K[] {
  const typed = kommuneKey(raw);
  if (typed.length < 3) return [];
  const exact = kommuner.filter((k) => k.keys.includes(typed));
  if (exact.length > 0) return exact.length > MAX_GUESSES ? [] : exact;
  if (typed.length < 4) return [];
  const near = kommuner.filter((k) => k.keys.some((w) => w[0] === typed[0] && oneOff(typed, w)));
  return near.length > MAX_GUESSES ? [] : near;
}

// The 404 guess used to be added after the bundle mounted, above the two ways back and the company list, so on a phone
// everything under it jumped down (CLS 0.10 for "/netselskab/trefor" at 375 px) just as the visitor reached for a link.
// Now the static 404 prints the "Mente du" row with one hidden link per company (GuessCompany), and this inline script,
// placed right after it, runs the same guess on the address and shows the row before the first paint. React then makes
// the same choice from guessCompanies, so a client-side move, which runs no inline script, ends in the same state.
// tests/unit/guess.test.ts runs this script against guessCompanies and typedFromPath on every slug and its near misses.
// Joined from an array on purpose: built as one `+` chain with an interpolated MAX_GUESSES, the production build kept only
// the last pieces in the HTML. The e2e test with the bundle blocked catches that.
export const GUESS_SCRIPT = [
  `(function(){var r=document.querySelector("[data-guess-row]");if(!r)return;`,
  `if(/`,
  LIST_PATH.source,
  `/i.test(location.pathname)){var a=r.querySelector("[data-guess-list]");if(a){a.hidden=false;r.hidden=false}return}`,
  `function O(a,b){var i=0,s,l;if(a.length===b.length){while(i<a.length&&a.charAt(i)===b.charAt(i))i++;`,
  `return i<a.length-1&&a.charAt(i)===b.charAt(i+1)&&a.charAt(i+1)===b.charAt(i)&&a.slice(i+2)===b.slice(i+2)}`,
  `if(a.length<b.length){s=a;l=b}else{s=b;l=a}if(l.length-s.length!==1)return false;`,
  `while(i<s.length&&s.charAt(i)===l.charAt(i))i++;return s.slice(i)===l.slice(i+1)}`,
  `if(/`,
  KOMMUNE_PATH.source,
  `/i.test(location.pathname)){var K=r.querySelectorAll("[data-guess-kommune]"),q=location.pathname.replace(/\\/+$/,"").split("/").pop()||"",e=[],z=[],o,y;`,
  `try{q=decodeURIComponent(q)}catch(e2){}`,
  `q=q.toLowerCase().replace(/\\u00e6/g,"ae").replace(/\\u00f8/g,"oe").replace(/\\u00e5/g,"aa").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"")`,
  `.replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").replace(/-(?:regions)?kommune$/,"").replace(/aa/g,"a").replace(/ae/g,"a").replace(/oe/g,"o").replace(/-/g,"");`,
  `if(q.length<3)return;`,
  `for(o=0;o<K.length;o++){y=K[o].getAttribute("data-guess-kommune").split(" ");if(y.indexOf(q)>=0)e.push(K[o]);`,
  `else if(q.length>=4)for(var u=0;u<y.length;u++)if(y[u].charAt(0)===q.charAt(0)&&O(q,y[u])){z.push(K[o]);break}}`,
  `if(e.length)z=e;if(!z.length||z.length>`,
  String(MAX_GUESSES),
  `)return;for(o=0;o<z.length;o++)z[o].hidden=false;r.hidden=false;return}`,
  `var l=r.querySelectorAll("[data-guess-slug]"),s=location.pathname.replace(/\\/+$/,"").split("/").pop()||"";`,
  `try{s=decodeURIComponent(s)}catch(e){}`,
  `var t=s.toLowerCase().trim().replace(/[\\s_]+/g,"-").replace(/\\u00e6/g,"ae").replace(/\\u00f8/g,"oe").replace(/\\u00e5/g,"aa").replace(/[^a-z0-9-]/g,"");`,
  `if(t.length<2)return;`,
  `var h=t.split("-")[0],d=[],m=Infinity,n=0,i,g,f,x;`,
  `if(t.length===2){for(i=0;i<l.length;i++){f=l[i].getAttribute("data-guess-slug").split("-")[0];if(f===t){d.push(i);n++}}if(!n||n>`,
  String(MAX_GUESSES),
  `)return;for(i=0;i<d.length;i++)l[d[i]].hidden=false;r.hidden=false;return}`,
  `function D(a,b){var w=[],i,j,p,c;for(j=0;j<=b.length;j++)w[j]=j;for(i=1;i<=a.length;i++){p=w[0];w[0]=i;`,
  `for(j=1;j<=b.length;j++){c=w[j];w[j]=Math.min(w[j]+1,w[j-1]+1,p+(a.charAt(i-1)===b.charAt(j-1)?0:1));p=c}}return w[b.length]}`,
  `for(i=0;i<l.length;i++){g=l[i].getAttribute("data-guess-slug");f=g.split("-")[0];`,
  `x=g.indexOf(t)===0||l[i].getAttribute("data-guess-number")===t?0:Math.min(D(t,g),D(t,f)+1,h.length>=3?D(h,f)+1:h.length===2&&h===f?1.5:Infinity);`,
  `d.push(x);if(x<m)m=x}`,
  `if(m>Math.max(2,Math.floor(t.length/3)))return;`,
  `for(i=0;i<l.length;i++)if(d[i]===m)n++;`,
  `if(n>`,
  String(MAX_GUESSES),
  `)return;`,
  `for(i=0;i<l.length;i++)if(d[i]===m)l[i].hidden=false;r.hidden=false})()`,
].join("");
