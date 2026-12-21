import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000",
    headless: true,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      args:
        process.platform === "linux"
          ? [
              "--no-sandbox",
              "--ignore-gpu-blocklist",
              "--use-angle=vulkan",
              "--enable-features=Vulkan",
              "--disable-vulkan-surface",
            ]
          : ["--enable-unsafe-swiftshader"],
    },
  },
  reporter: "list",
});
