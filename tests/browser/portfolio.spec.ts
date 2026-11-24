import { test, expect } from "@playwright/test";
test("planets enter their own systems and history returns to deep space", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("canvas[data-scene-ready]")).toHaveCount(1);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await page.getByRole("button", { name: "Select Anas Masti planet" }).click();
  await expect(page).toHaveURL(/world=anas/);
  await expect(page.getByRole("button", { name: /01 Projects/ })).toBeVisible();
  await page.getByRole("button", { name: "Galaxy", exact: true }).click();
  await expect(page).not.toHaveURL(/world=/);
  await page.getByRole("button", { name: "Select Muzvn00 planet" }).click();
  await expect(page).toHaveURL(/world=muzvn00/);
  await expect(page.getByRole("button", { name: /Gameplay/ })).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/world=/);
});
test("satellites enter distinct worlds and Escape returns to orbit", async ({
  page,
}) => {
  await page.goto("/?world=anas");
  await page.getByRole("button", { name: /01 Projects/ }).click();
  await expect(
    page.getByRole("region", { name: "Artifacts", exact: true })
  ).toBeVisible();
  await expect(page.locator(".project-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Show Searchivo details" }).click();
  await expect(
    page.locator("#searchivo").getByRole("link", { name: "Source" })
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("region", { name: "Artifacts", exact: true })
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: /01 Projects/ })).toBeFocused();
  await page.getByRole("button", { name: /02 Skills/ }).click();
  await expect(
    page.getByRole("region", { name: "Neural constellation", exact: true })
  ).toBeVisible();
  await page.getByRole("button", { name: "Return to orbit" }).click();
  await page.getByRole("button", { name: /Contact/ }).click();
  await expect(page.getByLabel("First name")).toBeVisible();
});
test("zoom and drag change the actual rendered scene", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas[data-scene-ready]")).toHaveCount(1);
  await page.waitForTimeout(1800);
  const before = await page
    .getByRole("button", { name: "Select Anas Masti planet" })
    .boundingBox();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForTimeout(300);
  await page.mouse.move(700, 600);
  await page.mouse.down();
  await page.mouse.move(900, 630, { steps: 15 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = await page
    .getByRole("button", { name: "Select Anas Masti planet" })
    .boundingBox();
  expect(Math.abs((before?.x ?? 0) - (after?.x ?? 0))).toBeGreaterThan(5);
});
test("project filters and flip-card links work on direct routes", async ({
  page,
}) => {
  await page.goto("/projects");
  await expect(page.locator(".project-card")).toHaveCount(10);
  await expect(page.getByRole("region",{name:"Portfolio archive"}).getByRole("article")).toHaveCount(2);
  await page.getByRole("button", { name: /Libraries/ }).click();
  await expect(page.locator(".project-card")).toHaveCount(2);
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
  await page
    .locator("#constellation-reading")
    .getByRole("link", { name: "Qeblah" })
    .click();
  await expect(page).toHaveURL(/projects\?world=muzvn00#qeblah/);
});
test("gameplay loads a privacy embed only after play", async ({ page }) => {
  await page.goto("/?world=muzvn00");
  await page.getByRole("button", { name: /Gameplay/ }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.route("https://www.youtube-nocookie.com/**", (r) =>
    r.fulfill({ body: "Player test" })
  );
  await page.getByRole("button", { name: /Load player for STRAY/ }).click();
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    /youtube-nocookie.com/
  );
  await page.getByRole("button", { name: "Close STRAY player" }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
});
test("reduced motion retains planet and satellite navigation without WebGL", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Reduced motion" })
  ).toBeDisabled();
  await page.getByRole("button", { name: "Select Anas Masti planet" }).click();
  await page.getByRole("button", { name: "projects", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Artifacts", exact: true })
  ).toBeVisible();
});
test("context loss retains functional destinations", async ({ page }) => {
  await page.goto("/?world=anas");
  await expect(page.locator("canvas")).toHaveCount(1);
  await page
    .locator("canvas")
    .evaluate((c) => c.dispatchEvent(new Event("webglcontextlost")));
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "projects", exact: true }).click();
  await expect(page.locator(".project-card")).toHaveCount(1);
});
for (const width of [360, 390, 768, 1440])
  test(`all routes fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/projects", "/skills", "/youtube", "/contact"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
    }
  });
test("mobile planets and satellites remain reachable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator("canvas[data-scene-ready]")).toHaveCount(1);
  await page.getByRole("button", { name: "Select Anas Masti planet" }).click();
  await page.getByRole("button", { name: /Contact/ }).click();
  await expect(page.getByLabel("First name")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Motion on" }).click();
  await expect(page.locator("canvas")).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Motion off" })
  ).toHaveAttribute("aria-pressed", "false");
});
test("no JavaScript still offers direct content links", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(
    `${process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000"}/?world=muzvn00`
  );
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Muzvn00"
  );
  await page.getByRole("link", { name: "Projects", exact: true }).click();
  await expect(page).toHaveURL(/projects/);
  await context.close();
});

test("project deck browses and filters; skills respond; contact reacts without sending", async ({
  page,
}) => {
  await page.goto("/?world=anas");
  await page.getByRole("button", { name: /Projects/i }).click();
  await page.getByRole("button", { name: "Next project" }).click();
  await expect(
    page.getByRole("button", { name: /Show ILM.*details/ })
  ).toBeVisible();
  await page.getByRole("button", { name: "Libraries", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Show Searchivo details" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Return to orbit" }).click();
  await page.getByRole("button", { name: /Skills/i }).click();
  await page
    .getByRole("button", { name: "Mobile development", exact: true })
    .click();
  await page.getByRole("button", {name:"React Native", exact:true}).click();
  await expect(page.getByRole("button", {name:"React Native",exact:true})).toHaveAttribute("aria-pressed","true");
  const heading = page.getByRole("slider", {name:"Device heading"});
  await heading.focus();
  await heading.press("ArrowRight");
  await expect(heading).toHaveValue("46");
  await page.getByRole("button", { name: "Return to orbit" }).click();
  await page.getByRole("button", { name: /Contact/i }).click();
  await page
    .getByRole("button", { name: "Say hello to the space bot" })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".bot-bubble")).toContainText("Boop received");
  await page.getByLabel("First name").fill("Ada");
  await expect(page.locator('.mission-fuel i[data-filled="true"]')).toHaveCount(
    1
  );
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByRole("button", { name: "Set reply address", exact: true }).click();
  await page.getByLabel("Email address").fill("ada@example.com");
  const phone = page.getByRole("textbox", { name: /Phone/ });
  await phone.fill("call me tomorrow");
  await page.getByRole("button", { name: "Write message", exact: true }).click();
  await expect(phone).toBeFocused();
  await expect(page.locator("#phone-hint")).toBeVisible();
  await phone.fill("+212 612 345 678");
  await page.getByRole("button", { name: "Write message", exact: true }).click();
  await page.getByRole("button", { name: "Quick question" }).click();
  await expect(page.getByLabel("What are you thinking?")).toHaveValue(
    "I have a question about "
  );
  await expect(
    page.getByRole("button", { name: "Launch message" })
  ).toBeVisible();
});

test("pausing inside a world preserves both planets on return and reload", async ({
  page,
}) => {
  await page.goto("/?world=anas");
  await page.getByRole("button", { name: /01 Projects/ }).click();
  await page.getByRole("button", { name: "Motion on" }).click();
  await page.getByRole("button", { name: "Return to orbit" }).click();
  await page.getByRole("button", { name: "Galaxy", exact: true }).click();
  for (const name of ["Anas Masti", "Muzvn00"]) {
    const planet = page.getByRole("button", { name: `Select ${name} planet` });
    await expect(planet).toBeVisible();
    await expect(planet).toBeInViewport();
  }
  await expect(page.locator("canvas[data-scene-ready]")).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Motion off" })).toBeVisible();
  await page.getByRole("button", { name: "Select Muzvn00 planet" }).click();
  await expect(page.getByRole("button", { name: /Gameplay/ })).toBeInViewport();
  await page.getByRole("button", { name: "Motion off" }).click();
  await expect(page.getByRole("button", { name: "Motion on" })).toBeVisible();
});
test("Writing tunes Medium posts and handles feed failure", async ({
  page,
}) => {
  await page.route("**/api/medium", (route) =>
    route.fulfill({
      json: {
        posts: [
          {
            title: "First signal",
            link: "https://anasmasti.medium.com/first",
            date: "Today",
            image: "",
          },
          {
            title: "Second signal",
            link: "https://anasmasti.medium.com/second",
            date: "Yesterday",
            image: "",
          },
        ],
      },
    })
  );
  await page.goto("/?world=anas");
  await page.getByRole("button", { name: /Writing/ }).click();
  await expect(
    page.getByRole("heading", { name: "First signal" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Next article" }).click();
  await expect(
    page.getByRole("link", { name: "Read on Medium" })
  ).toHaveAttribute("href", "https://anasmasti.medium.com/second");
  await page.getByRole("button", { name: "Return to orbit" }).click();
  await page.unroute("**/api/medium");
  await page.route("**/api/medium", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" })
  );
  await page.getByRole("button", { name: /Writing/ }).click();
  await expect(
    page.getByRole("link", { name: "Visit my Medium" })
  ).toBeVisible();
});

test("return flight yields to drag and planet surfaces remain selectable", async ({page}) => {
 await page.setViewportSize({width:1100,height:800});
 await page.goto("/?world=anas");
 await page.getByRole("button",{name:/01 Projects/}).click();
 await page.getByRole("button",{name:"Return to orbit"}).click();
 await page.getByRole("button",{name:"Galaxy",exact:true}).click();
 await page.mouse.move(550,490);await page.mouse.down();await page.mouse.move(650,490,{steps:8});await page.mouse.up();
 await expect(page).not.toHaveURL(/world=/);
 const planet=page.getByRole("button",{name:"Select Muzvn00 planet"});
 await expect(planet).toBeInViewport();
 // The surface sits directly above its projected label.
 await page.waitForTimeout(900);
 const label=await planet.boundingBox();
 if(!label) throw new Error("Planet label missing");
 await page.mouse.click(label.x+label.width/2,label.y-45);
 await expect(page).toHaveURL(/world=muzvn00/);
 await expect(page.getByRole("link",{name:"Browse the repo"})).toHaveAttribute("href","https://github.com/anasmasti/portfolio-next");
});

test("refresh never paints the old static planets while WebGL starts", async ({page}) => {
  const response = await page.request.get("/");
  expect(await response.text()).not.toContain('class="universe-fallback"');
  await page.goto("/");
  await expect(page.locator("canvas[data-scene-ready]")).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole("button", { name: "Select Anas Masti planet" })).toBeVisible();
  await expect(page.locator(".universe-fallback")).toHaveCount(0);
});
test("browser history restores the destination and its orbit", async ({page}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByLabel("Select Anas Masti planet").click();
  await page.getByRole("button",{name:"projects",exact:true}).click();
  await expect(page).toHaveURL(/view=projects/);
  await page.reload();
  await expect(page.getByRole("region",{name:"Artifacts"})).toBeVisible();
  await page.goBack();
  await expect(page.locator(".universe")).toHaveAttribute("data-destination","galaxy");
  await page.goForward();
  await expect(page.getByRole("region",{name:"Artifacts"})).toBeVisible();
  await page.getByLabel("Return to orbit").click();
  await expect(page).toHaveURL(/\?world=anas$/);
});

test("large multilingual form reaches the action", async ({page}) => {
  await page.goto("/contact");
  await page.getByLabel("First name").fill("田".repeat(100));
  await page.getByLabel("Last name").fill("田".repeat(100));
  await page.getByRole("button",{name:"Set reply address"}).click();
  await page.getByLabel("Email address").fill("a".repeat(60)+"@example.com");
  await page.getByRole("button",{name:"Write message"}).click();
  await page.getByLabel("What are you thinking?").fill("田".repeat(5000));
  // Trip the honeypot so the action acknowledges the full payload without delivery.
  await page.locator('[name=website]').evaluate(el => { (el as HTMLInputElement).value = "test"; });
  const request = page.waitForRequest(r=>r.method()==="POST");
  await page.getByRole("button",{name:"Launch message"}).click();
  expect((await request).postDataBuffer()!.length).toBeGreaterThan(16384);
  await expect(page.locator(".form-status")).toHaveText("Your message could not be sent. Please try again.");
});
