import path from "node:path";
import type { NextConfig } from "next";

// The monorepo root: npm workspaces hoist node_modules there, and the
// shared packages live beside this app.
const workspaceRoot = path.join(__dirname, "../..");

const nextConfig: NextConfig = {
  // `next dev` would write its own AGENTS.md here; ours is at the root.
  agentRules: false,
  turbopack: {
    root: workspaceRoot,
  },
  outputFileTracingRoot: workspaceRoot,
  // Read from disk by server/book-catalog.ts, which tracing can't see.
  outputFileTracingIncludes: {
    "/api/v1/[operation]": ["./server/book-catalog.tsv.gz"],
    "/api/mcp": ["./server/book-catalog.tsv.gz"],
  },
  // Shared workspace packages ship TypeScript source.
  transpilePackages: ["@readers-choice/core", "@readers-choice/contract"],
  async headers() {
    return [
      // Links we email carry a token, which mustn't reach another site.
      ...["/verify-email", "/reset-password"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      })),
      {
        // The OAuth consent screen must never be framed, or another site
        // could overlay it and trick a click on Allow (clickjacking).
        source: "/oauth/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
  experimental: {
    // Going back to a page visited in the last 30 seconds shows it at once.
    // Until then it can miss what other members just did; the reader's own
    // changes clear it, because their actions call revalidatePath.
    staleTimes: { dynamic: 30 },
  },
  images: {
    // 31 days: a cover's URL always has the same picture. This covers Google
    // avatars too, so a new photo at an old address could take that long.
    minimumCacheTTL: 31 * 24 * 60 * 60,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "books.google.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "covers.openlibrary.org",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
