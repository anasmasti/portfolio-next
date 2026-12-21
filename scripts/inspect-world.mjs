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
const p = await b.newPage({ viewport: { width: 390, height: 900 } });
await p.goto("http://host.docker.internal:3000/?world=anas");
await p.getByRole("button", { name: /Contact/ }).click();
await p.waitForTimeout(1500);
console.log(
  await p.evaluate(() =>
    [
      "body",
      ".universe",
      ".world-contact",
      ".contact-layout",
      ".leave-world",
    ].map((s) => {
      const e = document.querySelector(s);
      return [
        s,
        e.getBoundingClientRect().toJSON(),
        e.scrollLeft,
        getComputedStyle(e).transform,
      ];
    })
  )
);
await b.close();
