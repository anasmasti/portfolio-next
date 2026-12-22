import { test, expect, type Page } from "@playwright/test";

const pages = [
  ["/about", "About"],
  ["/projects", "Projects"],
  ["/skills", "Skills"],
  ["/writing", "Writing"],
  ["/youtube", "Gameplay"],
  ["/contact", "Contact"],
] as const;

for (const width of [360, 390, 768, 1440])
  test(`every page fits ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, name] of pages) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
    }
  });

test("projects show their details and links without a click", async ({
  page,
}) => {
  await page.goto("/projects");
  await expect(page.locator(".project")).toHaveCount(15);
  await expect(
    page
      .getByRole("region", { name: "Previous portfolios" })
      .getByRole("article")
  ).toHaveCount(3);
  await expect(
    page.locator("#searchivo").getByRole("link", { name: "Source" })
  ).toHaveAttribute("href", "https://github.com/yovi-labs/searchivo");
});

test("a skill can be tried and leads to its project", async ({ page }) => {
  await page.goto("/skills");
  const mobile = page.getByRole("region", { name: "Mobile development" });
  await mobile.getByText("Try Qeblah").click();
  await mobile.getByLabel("Device heading").fill("94");
  await expect(mobile.getByText("Aligned")).toBeVisible();
  await mobile.getByRole("link", { name: "Qeblah" }).click();
  await expect(page).toHaveURL(/projects#qeblah/);
  await expect(page.locator("#qeblah")).toBeInViewport();
});

test("the name and the menu do not wait for the scene", async ({ page }) => {
  // The scene never arrives, so everything here works without it.
  await page.route("**/*", (route) =>
    route.request().resourceType() === "script"
      ? route.abort()
      : route.continue()
  );
  for (const size of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.locator(".worlds-door-role").first()).toBeVisible();
    const projects = page.getByRole("link", { name: "Projects", exact: true });
    await expect(projects).toBeHidden();
    await page.getByRole("button", { name: "Menu" }).click();
    await projects.click();
    await expect(page).toHaveURL(/projects/);
  }
});

test("a phone finds the other pages behind the menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Skills", exact: true }).click();
  await expect(page).toHaveURL(/skills/);
});

test("no JavaScript still offers every page", async ({ browser }) => {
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
    page.getByRole("heading", { name: "Frontend engineering" })
  ).toBeVisible();
  await page.goto(new URL("/contact", page.url()).href);
  await expect(
    page.getByRole("link", { name: "Message Anas on LinkedIn" })
  ).toHaveAttribute("href", "https://www.linkedin.com/in/anasmasti/");
  await expect(page.getByRole("button", { name: "Send message" })).toBeHidden();
  await context.close();
});

async function write(page: Page, message: string) {
  await page.goto("/contact");
  await page.getByLabel("First name").fill("田".repeat(100));
  await page.getByLabel("Last name").fill("田".repeat(100));
  await page.getByLabel("Email address").fill("ada@example.com");
  await page.getByRole("textbox", { name: "Message" }).fill(message);
}

test("a wrong phone number is explained and holds the letter back", async ({
  page,
}) => {
  let sent = 0;
  page.on("request", (request) => (sent += +(request.method() === "POST")));
  await write(page, "A test message for the desk.");
  await page.getByLabel("Phone number").fill("123");
  await expect(page.getByText("Use 7–15 digits")).toBeVisible();
  await page.getByRole("button", { name: "Send message" }).click();
  expect(sent).toBe(0);
  await page.getByLabel("Phone number").fill("+212 600 000 000");
  await expect(page.getByText("Use 7–15 digits")).toBeHidden();
});

test("a long letter in any language reaches the action", async ({ page }) => {
  await write(page, "田".repeat(5000));
  const collab = page.getByRole("button", { name: "Collab" });
  await collab.click();
  await expect(collab).toHaveAttribute("aria-pressed", "true");
  // Trip the honeypot so the action acknowledges the full payload without delivery.
  await page.locator("[name=website]").evaluate((el) => {
    (el as HTMLInputElement).value = "test";
  });
  const request = page.waitForRequest((r) => r.method() === "POST");
  await page.getByRole("button", { name: "Send message" }).click();
  expect((await request).postDataBuffer()!.length).toBeGreaterThan(15000);
  await expect(page.locator(".letter-status")).toHaveText(
    "Your message could not be sent. Please try again."
  );
  await expect(page.getByRole("textbox", { name: "Message" })).toHaveValue(
    "田".repeat(5000)
  );
  await expect(collab).toHaveAttribute("aria-pressed", "true");
});
