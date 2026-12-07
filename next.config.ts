import type { NextConfig } from "next";

// Export statique hébergé gratuitement sur GitHub Pages (ou Firebase Hosting).
// Sur GitHub Pages l'application vit sous /<nom-du-depot> : le workflow fournit NEXT_PUBLIC_BASE_PATH.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  ...(basePath ? { basePath } : {}),
};

export default nextConfig;
