import { addressTown } from "@/lib/search";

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
  if (typed.length < 3) return [];
  const typedFirst = typed.split("-")[0];
  const scored = companies.map((c) => {
    const first = c.slug.split("-")[0];
    return {
      c,
      // A typed prefix ("radius") or the netselskab number ("791") counts as a match of the page. The first word is
      // compared on its own too, so "cerius-elnet" means Cerius, not Radius (whose full slug is fewer edits away).
      d:
        c.slug.startsWith(typed) || c.number === typed
          ? 0
          : Math.min(distance(typed, c.slug), distance(typed, first) + 1, typedFirst.length >= 3 ? distance(typedFirst, first) + 1 : Infinity),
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
  `var l=r.querySelectorAll("[data-guess-slug]"),s=location.pathname.replace(/\\/+$/,"").split("/").pop()||"";`,
  `try{s=decodeURIComponent(s)}catch(e){}`,
  `var t=s.toLowerCase().trim().replace(/[\\s_]+/g,"-").replace(/\\u00e6/g,"ae").replace(/\\u00f8/g,"oe").replace(/\\u00e5/g,"aa").replace(/[^a-z0-9-]/g,"");`,
  `if(t.length<3)return;`,
  `function D(a,b){var w=[],i,j,p,c;for(j=0;j<=b.length;j++)w[j]=j;for(i=1;i<=a.length;i++){p=w[0];w[0]=i;`,
  `for(j=1;j<=b.length;j++){c=w[j];w[j]=Math.min(w[j]+1,w[j-1]+1,p+(a.charAt(i-1)===b.charAt(j-1)?0:1));p=c}}return w[b.length]}`,
  `var h=t.split("-")[0],d=[],m=Infinity,n=0,i,g,f,x;`,
  `for(i=0;i<l.length;i++){g=l[i].getAttribute("data-guess-slug");f=g.split("-")[0];`,
  `x=g.indexOf(t)===0||l[i].getAttribute("data-guess-number")===t?0:Math.min(D(t,g),D(t,f)+1,h.length>=3?D(h,f)+1:Infinity);`,
  `d.push(x);if(x<m)m=x}`,
  `if(m>Math.max(2,Math.floor(t.length/3)))return;`,
  `for(i=0;i<l.length;i++)if(d[i]===m)n++;`,
  `if(n>`,
  String(MAX_GUESSES),
  `)return;`,
  `for(i=0;i<l.length;i++)if(d[i]===m)l[i].hidden=false;r.hidden=false})()`,
].join("");
