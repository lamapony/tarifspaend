"use client";

import { useState } from "react";
import { andList } from "@/lib/meters";
import { OUTLINE_BUTTON } from "@/lib/ui";

/**
 * "Del linket": hands over the link that opens the home page on this company (and season, when one was chosen, and the
 * "Flyt forbruget" inputs once they are not the preset's, so the friend sees the saving the sender saw).
 *
 * The browser's own share button is not enough: the home page's canonical URL has no hash, and Safari on iPhone shares
 * the canonical URL without the fragment (WebKit bug 250317, open), so a friend got the preset company instead. The Web
 * Share API and the clipboard take the URL we give them, hash included. No third party, nothing stored.
 *
 * `what`: what else the link opens besides the company, named in the caption ("vintertariffen", "din beregning (…)").
 * `company`: null while the panel shows the preset (no company chosen, or an unknown link). The link then names no
 * company and the caption says the friend chooses their own, so the preset never reaches them as the sender's choice.
 * `text`: the message the share sheet sends with the link (the two answer figures, `shareText`), only with a company.
 * The clipboard gets the bare link, so it still works when pasted into an address bar.
 */
export function ShareLink({ hash, company, what = [], text = null }: { hash: string; company: string | null; what?: string[]; text?: string | null }) {
  // Keyed on the hash by the caller, so "kopieret" never outlives the link it was said about.
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}/${hash}`;
    if (typeof navigator.share === "function") {
      try {
        const title = company ? `${company}: nettarif time for time` : "Hvad koster en kWh hos dit netselskab?";
        await navigator.share(company && text ? { title, text, url } : { title, url });
        return;
      } catch (e) {
        // The visitor closed the share sheet: nothing to do. Any other failure falls through to copying.
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // No clipboard (an old browser, a blocked permission): the link in a box the visitor can copy from.
      window.prompt("Kopiér linket", url);
    }
  };
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="share">
      <div className="min-w-0 max-w-[40rem]">
        <p className="text-[1rem]">{company ? `Send prisen for ${company} til en anden.` : "Send siden til en anden."}</p>
        <p className="text-[0.875rem] text-muted">
          {company
            ? `Linket åbner siden med ${andList([company, ...what])}.`
            : what.length
              ? `Du har ikke valgt et netselskab, så linket åbner siden med ${andList(what)}, og modtageren vælger selv sit netselskab.`
              : "Du har ikke valgt et netselskab, så linket åbner forsiden, og modtageren vælger selv sit netselskab."}
          {hash ? " Browserens egen del-knap sender i nogle browsere kun forsiden." : ""}
        </p>
      </div>
      {/* Fixed width, so the label change never moves the row. */}
      <button type="button" onClick={share} className={`${OUTLINE_BUTTON} min-w-[13rem]`}>
        {copied ? "Linket er kopieret" : "Del linket"}
      </button>
      <p className="sr-only" role="status">
        {copied ? (company ? `Linket til ${company} er kopieret.` : "Linket er kopieret.") : ""}
      </p>
    </div>
  );
}
