import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Site";

export const metadata: Metadata = { title: "Siden findes ikke | Tarifspænd", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <Page>
      <h1 className="text-[28px] font-semibold">Siden findes ikke</h1>
      <p className="mt-3 text-[16px]">
        Adressen er forkert eller siden er flyttet. Gå til <Link href="/">forsiden</Link> eller se <Link href="/netselskaber">alle netselskaber</Link>.
      </p>
    </Page>
  );
}
