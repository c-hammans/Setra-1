import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    // Embed metadata in the built client, so an old PWA shows its own build.
    NEXT_PUBLIC_SETRA_BUILD_TIME: new Date().toISOString(),
    NEXT_PUBLIC_SETRA_BUILD_COMMIT: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "",
  },
};

export default nextConfig;
