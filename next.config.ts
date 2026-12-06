import type { NextConfig } from "next";

/**
 * Security headers for every response.
 *
 * `frame-ancestors 'self'` / `X-Frame-Options: SAMEORIGIN` because the Study
 * Hub iframes our own material files. Inline scripts stay allowed because
 * Next.js injects inline bootstrap scripts unless nonces are wired through the
 * whole app; that is a larger change than this hardening pass.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://cdn.onesignal.com",
  "connect-src 'self' https://onesignal.com https://*.onesignal.com",
  // `data:` because the assignment scanner previews a captured PDF in a
  // `data:application/pdf` iframe.
  "frame-src 'self' blob: data: https://onesignal.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    // Camera/microphone stay available to our own origin: the study hub
    // scanner and the assignment scanner call getUserMedia. Geolocation is
    // unused, so it stays off.
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(self), geolocation=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  serverExternalPackages: ["@prisma/client", "bcryptjs", "web-push"],
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "date-fns",
      "framer-motion",
      "radix-ui",
      "sonner",
    ],
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
