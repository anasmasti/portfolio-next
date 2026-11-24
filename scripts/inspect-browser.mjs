import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
await fs.mkdir("artifacts/screenshots", { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
for (const [name, url] of [
  ["home-anas", "/"],
  ["home-muzvn00", "/?world=muzvn00"],
  ["projects", "/projects"],
  ["skills", "/skills"],
  ["contact", "/contact"],
  ["youtube", "/youtube?world=muzvn00"],
]) {
  await page.goto(`http://127.0.0.1:3000${url}`);
  await page.evaluate(() => document.fonts.ready);
  if (name.startsWith("home") || name === "contact" || name === "youtube")
    await page.locator("canvas").waitFor({ timeout: 15000 });
  await page.waitForTimeout(700);
  await page.screenshot({
    path: `artifacts/screenshots/${name}.png`,
    fullPage: true,
  });
  if (name === "home-anas")
    await page.screenshot({
      path: "artifacts/screenshots/home-desktop.png",
      fullPage: false,
    });
  console.log(
    name,
    JSON.stringify(
      await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        viewport: innerWidth,
        h1: document.querySelector("h1")?.textContent,
        canvas: !!document.querySelector("canvas"),
      }))
    )
  );
}
await page.setViewportSize({ width: 390, height: 844 });
await page.goto("http://127.0.0.1:3000/");
await page.waitForTimeout(2000);
await page.screenshot({
  path: "artifacts/screenshots/home-mobile.png",
  fullPage: true,
});
console.log("errors", JSON.stringify(errors));
await browser.close();
