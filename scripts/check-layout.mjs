import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  headless: true,
});
for (const width of [360, 390, 768]) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: "reduce",
  });
  for (const path of ["/", "/projects", "/skills", "/youtube", "/contact"]) {
    await page.goto("http://127.0.0.1:3000" + path);
    console.log(
      width,
      path,
      await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        overflow: [...document.querySelectorAll("body *")]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.right > innerWidth + 1 && r.width > 0;
          })
          .slice(-8)
          .map((e) => ({
            tag: e.tagName,
            class: e.className,
            right: e.getBoundingClientRect().right,
            text: e.textContent?.slice(0, 40),
          })),
      }))
    );
  }
  await page.close();
}
await browser.close();
