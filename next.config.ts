import type { NextConfig } from "next";

// Fully static site: `next build` writes plain files to out/ for Cloudflare Pages.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
  poweredByHeader: false,
  // Inline the (small) Tailwind CSS into the HTML: one less render-blocking request on slow mobile networks.
  experimental: { inlineCss: true },
};

export default nextConfig;
