import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["@electric-sql/pglite"],
  // The existing static website lives in public/. Serve it at "/" and keep
  // the stamp card pages (/stamp, /counter, /owner) on the same domain.
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/index.html" }],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/stamp",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/counter",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/owner",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
