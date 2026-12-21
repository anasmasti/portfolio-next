import { chromium } from "@playwright/test";
for (const args of [
  [
    "--use-angle=vulkan",
    "--enable-features=Vulkan",
    "--disable-vulkan-surface",
  ],
  ["--use-gl=angle", "--use-angle=gl"],
]) {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--ignore-gpu-blocklist",
      "--enable-unsafe-webgpu",
      ...args,
    ],
  });
  const p = await b.newPage();
  console.log(
    args,
    await p.evaluate(
      () => !!document.createElement("canvas").getContext("webgl2")
    )
  );
  await b.close();
}
