// eslint-disable-next-line @typescript-eslint/no-require-imports -- this file is CommonJS
const { version } = require("./package.json");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: { ASSET_VERSION: version },
  experimental: { serverActions: { bodySizeLimit: "32kb" } },
  async headers() {
    const production = process.env.NODE_ENV === "production";
    const policy = [
      "default-src 'self'",
      // wasm-unsafe-eval lets the Draco model decoder compile its WebAssembly.
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" +
        (production ? "" : " 'unsafe-eval'"),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://cdn-images-1.medium.com https://i.ytimg.com",
      "font-src 'self' data:",
      // blob: lets the 3D model loader read its embedded textures.
      "connect-src 'self' blob:" +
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
