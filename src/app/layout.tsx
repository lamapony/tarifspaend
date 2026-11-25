import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { IS_REAL_DOMAIN, SITE_URL } from "@/lib/constants";
import { OG_IMAGE } from "@/lib/seo";
import "./globals.css";

// IBM Plex Sans (SIL OFL 1.1, see fonts/OFL.txt), latin subset, variable weight, committed so builds never fetch fonts.
const plex = localFont({ src: "./fonts/IBMPlexSans-latin-var.woff2", weight: "100 700", display: "swap", variable: "--font-plex" });

const description = "Nettarif, spotpris, Energinets tariffer, elafgift og moms time for time for alle danske netselskaber. Tal fra Energinets Energi Data Service.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Tarifspænd: nettarif time for time",
  description,
  // Approved mark (docs/brand). SVG first for modern browsers, PNG fallbacks, 180 px touch icon on an opaque paper ground.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon-64.png", type: "image/png", sizes: "64x64" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  robots: IS_REAL_DOMAIN ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: "da_DK",
    siteName: "Tarifspænd",
    title: "Hvad koster en kWh hos dit netselskab?",
    description,
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", title: "Hvad koster en kWh hos dit netselskab?", description, images: ["/og.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    // The header's surface colour, so the browser bar and the header read as one strip.
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#162026" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="da" className={plex.variable} suppressHydrationWarning>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
