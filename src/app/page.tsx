import type { Metadata } from "next";
import { Explorer } from "@/components/Explorer";
import { Page } from "@/components/Site";
import { data } from "@/lib/data";
import { dateDa } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Nettarif time for time: hvad koster en kWh hos dit netselskab? | Tarifspænd",
  socialTitle: "Hvad koster en kWh hos dit netselskab, time for time?",
  description: `Se nettarif, spotpris, Energinets tariffer, elafgift og moms time for time for alle ${data.companies.length} netselskaber, og hvad det er værd at flytte elbil og vask væk fra kl. 17–21. Tal fra Energinet.`,
  path: "/",
});

const HASH_PENDING =
  "if(/(^#|&)selskab=/.test(location.hash)){var d=document.documentElement;d.setAttribute('data-hash-pending','');setTimeout(function(){d.removeAttribute('data-hash-pending')},3000)}";

export default function Home() {
  return (
    <Page>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">Hvad koster en kWh hos dit netselskab, time for time?</h1>
      <p className="mt-3 max-w-[38rem] text-[16px] leading-relaxed text-muted">
        Vælg dit netselskab og se, hvor kronen går hen: nettarif, spotpris, Energinet, elafgift og moms. Tariffer fra Energinets DataHub, hentet{" "}
        {dateDa(data.asOf)}.
      </p>
      {/* A shared link (#selskab=…) would first paint the default company until the bundle runs; hide the explorer until
          it has read the hash (Explorer removes the attribute; the timeout keeps it visible if the bundle never loads). */}
      <script dangerouslySetInnerHTML={{ __html: HASH_PENDING }} />
      <Explorer />
    </Page>
  );
}
