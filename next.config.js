/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "32kb" } },
  async headers() {
    const production = process.env.NODE_ENV === "production";
    const policy = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" +
        (production ? "" : " 'unsafe-eval'"),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://cdn-images-1.medium.com https://i.ytimg.com",
      "font-src 'self' data:",
      "connect-src 'self'" +
        (production ? "" : " ws://localhost:* ws://127.0.0.1:*"),
      "worker-src 'self' blob:",
      "frame-src https://www.youtube-nocookie.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: policy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn-images-1.medium.com" },
    ],
  },
};
module.exports = nextConfig;
