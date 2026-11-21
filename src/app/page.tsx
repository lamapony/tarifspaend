import type { Metadata } from "next";
import { Explorer } from "@/components/Explorer";
import { Page } from "@/components/Site";
import { data } from "@/lib/data";
import { dateDa } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Hvad koster en kWh hos dit netselskab? | Tarifspænd",
  socialTitle: "Hvad koster en kWh hos dit netselskab, time for time?",
  description: `Prisen pr. kWh time for time hos alle ${data.companies.length} netselskaber, delt i nettarif, spot, afgifter og moms, og hvad det sparer at flytte elbil og vask.`,
  path: "/",
});

// While a shared link (#selskab=…) waits for the bundle, the explorer is hidden (it would paint the default company).
// After 3 s it stays hidden and a line offers the company's own static page instead of showing another company's prices.
const HASH_PENDING =
  "if(/(^#|&)selskab=/.test(location.hash)){var d=document.documentElement;d.setAttribute('data-hash-pending','');setTimeout(function(){if(!d.hasAttribute('data-hash-pending'))return;var m=/(?:^#|&)selskab=([a-z0-9-]+)/i.exec(location.hash),a=document.getElementById('hash-slow-link');if(m&&a)a.href='/netselskab/'+m[1].toLowerCase();d.setAttribute('data-hash-slow','')},3000)}";

export default function Home() {
  return (
    <Page wide>
      <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight sm:text-[2.25rem]">Hvad koster en kWh hos dit netselskab?</h1>
      <p className="mt-2 max-w-[38rem] text-[1rem] text-muted">Tal fra Energinet, hentet {dateDa(data.asOf)}.</p>
      {/* A shared link (#selskab=…) would first paint the default company until the bundle runs; hide the explorer until
          it has read the hash (Explorer removes the attribute; the timeout keeps it visible if the bundle never loads). */}
      <script dangerouslySetInnerHTML={{ __html: HASH_PENDING }} />
      <p className="mt-5 hidden text-[1rem]" data-hash-slow-note>
        Siden indlæser netselskabet fra linket. Går det langsomt, kan du{" "}
        <a id="hash-slow-link" href="/netselskaber">
          åbne selskabets egen side
        </a>
        , der virker uden at vente.
      </p>
      <Explorer />
    </Page>
  );
}
