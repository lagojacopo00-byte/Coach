import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  env: { NEXT_PUBLIC_BUILD: (process.env.VERCEL_GIT_COMMIT_SHA ?? "locale").slice(0, 7) },
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/domenica", destination: "/settimane", permanent: false },
      { source: "/piano", destination: "/settimane", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
