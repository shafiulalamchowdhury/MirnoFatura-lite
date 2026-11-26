import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep native better-sqlite3 and playwright-core external to server bundles
  serverExternalPackages: ["better-sqlite3", "playwright-core"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
