import type { NextConfig } from "next";

// Fully static site: `next build` writes plain files to out/ for Cloudflare Pages.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
  poweredByHeader: false,
  // No experimental flags in the production build (experimental.inlineCss was dropped after the 20.11 review): the
  // small Tailwind file is one cached, immutable request (public/_headers).
};

export default nextConfig;
