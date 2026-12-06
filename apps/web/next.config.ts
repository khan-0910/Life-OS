import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
];

// GitHub Pages serves a static export under /Life-OS and cannot set response headers.
// STATIC_EXPORT builds the same export at the site root (the design checks run on it).
const pages = process.env.GITHUB_PAGES === "true";
const exported = pages || process.env.STATIC_EXPORT === "true";
const basePath = pages ? "/Life-OS" : "";

const config: NextConfig = {
  transpilePackages: ["@lifeos/domain"],
  poweredByHeader: false,
  devIndicators: false,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  ...(exported
    ? { output: "export", basePath, trailingSlash: true }
    : {
        async headers() {
          return [{ source: "/:path*", headers: securityHeaders }];
        },
        // The landing page is the static public/index.html (built with the design kit in public/assets);
        // an export copies it to the site root, and the dev server serves it here.
        async rewrites() {
          return [{ source: "/", destination: "/index.html" }];
        },
      }),
};

export default config;
