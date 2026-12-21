import { chromium } from "@playwright/test";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--ignore-gpu-blocklist",
    "--use-angle=vulkan",
    "--enable-features=Vulkan",
    "--disable-vulkan-surface",
  ],
});
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
p.on("pageerror", (e) => console.log(e.message));
for (const width of [1440, 390]) {
  await p.setViewportSize({ width, height: 900 });
  await p.goto("http://host.docker.internal:3000/?world=anas");
  for (const name of ["Projects", "Writing"]) {
    await p.getByRole("button", { name: new RegExp(name) }).click();
    await p.waitForTimeout(2200);
    await p.screenshot({ path: `artifacts/planet-led-${name}-${width}.png` });
    await p.getByRole("button", { name: "Return to orbit" }).click();
  }
}
await p.getByRole("button", { name: "Motion on" }).click();
await p.getByRole("button", { name: "Galaxy", exact: true }).click();
await p.waitForTimeout(800);
const first = await p.locator("canvas").screenshot();
await p.waitForTimeout(700);
const second = await p.locator("canvas").screenshot();
console.log({ pausedFramesIdentical: first.equals(second) });
await p.screenshot({ path: "artifacts/paused-return.png" });
await b.close();
