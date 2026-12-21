import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: [
    "--no-sandbox",
    "--ignore-gpu-blocklist",
    "--use-angle=vulkan",
    "--enable-features=Vulkan",
    "--disable-vulkan-surface",
  ],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
for (const width of [1440, 390]) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(base + "/?world=anas");
  await page.waitForTimeout(2500);
  console.log(await page.locator("canvas").count(), errors);
  await page.screenshot({ path: `artifacts/world-start-${width}.png` });
  for (const [name, id] of [
    ["Projects", "projects"],
    ["Skills", "skills"],
    ["Contact", "contact"],
  ]) {
    await page.getByRole("button", { name: new RegExp(name, "i") }).click();
    await page.waitForTimeout(1100);
    await page.screenshot({ path: `artifacts/world-${id}-${width}.png` });
    if (id === "projects") {
      await page
        .getByRole("button", { name: "Show Searchivo details" })
        .click();
      await page.waitForTimeout(750);
      await page.screenshot({ path: `artifacts/world-card-back-${width}.png` });
      await page.getByRole("button", { name: "Next project" }).click();
    }
    if (id === "contact") {
      await page
        .getByRole("button", { name: "Say hello to the space bot" })
        .focus();
      await page.keyboard.press("Enter");
      await page.getByLabel("First name").fill("Anas");
    }
    await page.getByRole("button", { name: "Return to orbit" }).click();
  }
}
console.log(JSON.stringify({ errors }));
await browser.close();
