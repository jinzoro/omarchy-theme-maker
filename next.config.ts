import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app is a local tool: no image optimizer, no telemetry, no external calls.
  images: { unoptimized: true },
  typedRoutes: false,
  experimental: {
    // Keep server actions small; we use route handlers for everything.
    serverActions: { bodySizeLimit: "40mb" },
  },
};

export default nextConfig;
