import type { Metadata } from "next";
import { Explorer } from "@/components/Explorer";
import { Page } from "@/components/Site";
import { data } from "@/lib/data";
import { dateDa } from "@/lib/format";

export const metadata: Metadata = {
  title: "Nettarif time for time: hvad koster en kWh hos dit netselskab? | Tarifspænd",
  description: `Se nettarif, spotpris, Energinets tariffer, elafgift og moms time for time for alle ${data.companies.length} netselskaber, og hvad det er værd at flytte elbil og vask væk fra kl. 17–21. Tal fra Energinet.`,
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <Page>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">Hvad koster en kWh hos dit netselskab, time for time?</h1>
      <p className="mt-3 max-w-[38rem] text-[16px] leading-relaxed text-muted">
        Vælg dit netselskab og se, hvor kronen går hen: nettarif, spotpris, Energinet, elafgift og moms. Tariffer gældende {dateDa(data.asOf)} fra Energinets
        DataHub.
      </p>
      <Explorer />
    </Page>
  );
}
