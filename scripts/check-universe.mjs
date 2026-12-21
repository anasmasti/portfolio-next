import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath:
    "C:/Users/anasm/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => console.log("ERROR", e.message));
await page.goto("http://127.0.0.1:3000");
await page.waitForTimeout(3500);
await page.screenshot({ path: "artifacts/universe-wide.png" });
await page.getByRole("button", { name: "Select Anas Masti planet" }).click();
await page.waitForTimeout(2500);
await page.screenshot({ path: "artifacts/universe-orbit.png" });
await page.getByRole("button", { name: /Projects/ }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: "artifacts/universe-projects.png" });
await page.getByRole("button", { name: "Return to orbit" }).click();
await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:3000");
await page.waitForTimeout(3000);
await page.screenshot({ path: "artifacts/universe-mobile.png" });
await browser.close();
