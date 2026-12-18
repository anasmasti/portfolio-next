import { test, expect } from "@playwright/test";

test("Contact keeps the form hidden until the relay projection starts", async ({
  page,
}) => {
  let releaseModel!: () => void;
  const modelGate = new Promise<void>((resolve) => {
    releaseModel = resolve;
  });
  await page.route("**/models/orbital-relay.glb", async (route) => {
    await modelGate;
    await route.continue();
  });
  try {
    await page.goto("/contact", { waitUntil: "domcontentloaded" });
    const relay = page.locator(".relay-layout");
    const form = page.locator(".relay-form");
    await expect(relay).toHaveAttribute("data-relay", "loading");
    await expect(form).toBeHidden();
    await relay.evaluate((element) => {
      const observer = new MutationObserver(() => {
        if (element.getAttribute("data-relay") !== "docked") return;
        const form = element.querySelector(".relay-form")!;
        element.setAttribute(
          "data-dock-form-visibility",
          getComputedStyle(form).visibility
        );
        observer.disconnect();
      });
      observer.observe(element, { attributeFilter: ["data-relay"] });
    });
    releaseModel();
    await expect(relay).toHaveAttribute("data-dock-form-visibility", "hidden");
    await relay.locator(".relay-composer").evaluate((element) => {
      const reveal = element.getAnimations()[0];
      reveal.pause();
      reveal.currentTime = (reveal.effect!.getTiming().delay ?? 0) + 50;
    });
    await expect(form).toBeVisible();
    const lastName = page.getByLabel("Last name");
    await lastName.click();
    await expect(lastName).toBeFocused();
  } finally {
    releaseModel();
  }
});

test("project filters and flip-card links work on direct routes", async ({
  page,
}) => {
  await page.goto("/projects");
  await expect(page.locator(".project-card")).toHaveCount(12);
  await expect(
    page.getByRole("region", { name: "Portfolio archive" }).getByRole("article")
  ).toHaveCount(3);
  await page.getByRole("button", { name: /Libraries/ }).click();
  await expect(page.locator(".project-card")).toHaveCount(3);
  const card = page.locator("#searchivo");
  await expect(card.getByRole("link")).toHaveCount(0);
  await card.getByRole("button", { name: "Show Searchivo details" }).click();
  await expect(card.getByRole("link", { name: "Source" })).toBeVisible();
  await card.getByRole("button", { name: "Show Searchivo cover" }).click();
  await expect(card.getByRole("link")).toHaveCount(0);
});
test("skill evidence retains the world and project anchor", async ({
  page,
}) => {
  await page.goto("/skills?world=muzvn00");
  await page
    .getByRole("button", { name: "Mobile development", exact: true })
    .click();
  await page.getByRole("button", { name: "Try Qeblah", exact: true }).click();
  await page
    .locator("#constellation-reading")
    .getByRole("link", { name: "Qeblah" })
    .click();
  await expect(page).toHaveURL(/projects\?world=muzvn00#qeblah/);
});
test("each lunar crate reveals its skill and returns keyboard focus on close", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/skills");
  const crates = page
    .getByRole("navigation", { name: "Skill chests" })
    .getByRole("button");
  await expect(crates).toHaveCount(7);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const crate of await crates.all()) {
    await crate.focus();
    await page.keyboard.press("Enter");
    const details = page.getByRole("dialog");
    await expect(details.getByRole("heading", { level: 2 })).toHaveText(
      (await crate.getAttribute("aria-label"))!
    );
    await page.keyboard.press("Escape");
    await expect(crate).toBeFocused();
  }
});
for (const width of [360, 390, 768, 1440])
  test(`all routes fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/about",
      "/projects",
      "/skills",
      "/youtube",
      "/contact",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
    }
  });
test("no JavaScript still offers direct content links", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    `${process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000"}/`
  );
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Muzvn00"
  );
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page).toHaveURL(/projects/);
  await page.goto(new URL("/skills", page.url()).href);
  await expect(
    page.getByRole("heading", { name: "Skills", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Frontend engineering" })
  ).toBeVisible();
  await page.goto(new URL("/contact", page.url()).href);
  await expect(
    page.getByRole("link", { name: "Message Anas on LinkedIn" })
  ).toHaveAttribute("href", "https://www.linkedin.com/in/anasmasti/");
  await expect(page.getByRole("button", { name: "Send message" })).toBeHidden();
  await context.close();
});

test("Contact readiness accounts for an invalid optional phone number", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/contact");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email address").fill("ada@example.com");
  await page
    .getByLabel("Message", { exact: true })
    .fill("A test message for the relay.");
  await expect(page.getByText("Ready to transmit")).toBeVisible();
  await page.getByRole("button", { name: /Add a phone number/ }).click();
  await page.getByLabel("Phone number").fill("123");
  await expect(page.getByText("Ready to transmit")).toBeHidden();
  await page.getByLabel("Phone number").fill("+212 600 000 000");
  await expect(page.getByText("Ready to transmit")).toBeVisible();
});

test("large multilingual form reaches the action", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("First name").fill("田".repeat(100));
  await page.getByLabel("Last name").fill("田".repeat(100));
  await page
    .getByLabel("Email address")
    .fill(
      "a".repeat(60) +
        "@" +
        "demo".repeat(12) +
        "." +
        "mail".repeat(12) +
        ".example.com"
    );
  await page.getByLabel("Message", { exact: true }).fill("田".repeat(5000));
  // Trip the honeypot so the action acknowledges the full payload without delivery.
  await page.locator("[name=website]").evaluate((el) => {
    (el as HTMLInputElement).value = "test";
  });
  const request = page.waitForRequest((r) => r.method() === "POST");
  await page.getByRole("button", { name: "Send message" }).click();
  expect((await request).postDataBuffer()!.length).toBeGreaterThan(16384);
  await expect(page.locator(".form-status")).toHaveText(
    "Your message could not be sent. Please try again."
  );
});
