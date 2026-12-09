import { test, expect } from "@playwright/test";
import type { Scene, WebGLRenderer } from "three";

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

test("Contact projects the form in place and can replay the relay signal", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1240, height: 844 });
  await page.goto("/?world=anas&view=contact");
  const field = page.getByLabel("First name");
  const stage = page.locator(".relay-layout");
  await expect(stage).toHaveAttribute("data-relay", "docked");
  await expect(field).toBeInViewport();
  expect(
    await page
      .locator(".world-contact")
      .evaluate((element) => element.scrollTop)
  ).toBe(0);

  await field.fill("Ada");
  const beam = await page.locator(".relay-trace").elementHandle();
  await page.getByRole("button", { name: /Project the contact form/ }).click();
  await expect
    .poll(() => beam!.evaluate((element) => element.isConnected))
    .toBe(false);
  await expect(page.locator(".relay-trace")).toHaveAttribute("d", /^M.+L/);
  await expect(field).toHaveValue("Ada");
});

test("Contact and Skills return to the same orbit camera after a drag", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const events = new EventTarget();
    let position: number[] | undefined;
    let resizeOrigin: number[] | undefined;
    let maxResizeDistance = 0;
    Object.assign(window, {
      __THREE_DEVTOOLS__: events,
      readOrbitCamera: () => position,
      trackResize: () => {
        resizeOrigin = position;
      },
      readResizeDistance: () => maxResizeDistance,
    });
    events.addEventListener("observe", (event) => {
      const candidate = (event as CustomEvent<WebGLRenderer>).detail;
      if (!("render" in candidate)) return;
      const render = candidate.render.bind(candidate);
      candidate.render = (scene, camera) => {
        if (scene.getObjectByProperty("type", "LOD")) {
          position = camera.position.toArray();
          if (resizeOrigin) {
            maxResizeDistance = Math.max(
              maxResizeDistance,
              Math.hypot(
                ...position.map((value, i) => value - resizeOrigin![i])
              )
            );
          }
        }
        render(scene, camera);
      };
    });
  });
  const readCamera = () =>
    page.evaluate(() =>
      (
        window as Window & { readOrbitCamera?: () => number[] }
      ).readOrbitCamera?.()
    );
  await page.setViewportSize({ width: 1120, height: 800 });
  await page.goto("/?world=anas");
  await expect(
    page.getByRole("button", { name: "Skills", exact: true })
  ).toBeVisible();
  await page.mouse.move(510, 410);
  await page.mouse.down();
  await page.mouse.move(605, 425, { steps: 12 });
  await page.mouse.up();
  // Let orbit controls finish damping before capturing the reference pose.
  await expect
    .poll(async () => {
      const before = await readCamera();
      await page.waitForTimeout(100);
      const after = await readCamera();
      return before && after
        ? Math.hypot(...after.map((value, i) => value - before[i]))
        : Infinity;
    })
    .toBeLessThan(0.001);
  const original = (await readCamera())!;
  for (const [name, landed] of [
    ["Contact", '[data-relay="docked"]'],
    ["Skills", '[data-stage="landed"]'],
  ]) {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const model = name === "Contact" ? "orbital-relay.glb" : "loot-chest.glb";
    await page.route(
      `**/models/${model}`,
      async (route) => {
        await gate;
        await route.continue();
      },
      { times: 1 }
    );
    try {
      await page.getByRole("button", { name, exact: true }).click();
      await expect
        .poll(
          async () => {
            const current = await readCamera();
            return current
              ? Math.hypot(...current.map((value, i) => value - original[i]))
              : 0;
          },
          { timeout: 2500 }
        )
        .toBeGreaterThan(0.12);
      await expect(page.locator(landed)).toHaveCount(0);
    } finally {
      release();
    }
    await expect(page.locator(landed)).toBeVisible({ timeout: 10000 });
    if (name === "Skills") {
      await page.evaluate(() =>
        (window as Window & { trackResize?: () => void }).trackResize?.()
      );
      await page.setViewportSize({ width: 660, height: 800 });
      await page.waitForTimeout(400);
      const distance = await page.evaluate(() =>
        (
          window as Window & { readResizeDistance?: () => number }
        ).readResizeDistance?.()
      );
      expect(distance).toBeLessThan(0.2);
      await page.setViewportSize({ width: 1120, height: 800 });
    }
    await page.getByRole("button", { name: "Return to orbit" }).click();
    await expect(page.locator(".universe")).toHaveAttribute(
      "data-destination",
      "galaxy"
    );
    await page.waitForTimeout(300);
    const returned = (await readCamera())!;
    expect(
      Math.hypot(...returned.map((value, i) => value - original[i]))
    ).toBeLessThan(0.04);
  }
});

test("Contact releases the dock and its lights when leaving orbit", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const observed: Scene[] = [];
    const events = new EventTarget();
    Object.assign(window, {
      __THREE_DEVTOOLS__: events,
      countOrbitRelays() {
        const scene = observed.find((s) =>
          s.getObjectByProperty("type", "LOD")
        );
        if (!scene) return -1;
        let count = 0;
        scene.traverse((obj) => {
          if (obj.name === "RelayBody") count++;
        });
        return count;
      },
      isOrbitRelayVisible() {
        const scene = observed.find((s) =>
          s.getObjectByProperty("type", "LOD")
        );
        let visible = false;
        scene?.traverseVisible((object) => {
          if (object.name === "Orbital relay preview") visible = true;
        });
        return visible;
      },
    });
    events.addEventListener("observe", (event) => {
      const object = (event as CustomEvent<Scene>).detail;
      if (object.isScene) observed.push(object);
    });
  });
  const count = () =>
    page.evaluate(() =>
      (
        window as Window & { countOrbitRelays?: () => number }
      ).countOrbitRelays?.()
    );
  const relayRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/models/orbital-relay.glb")
      relayRequests.push(request.url());
  });
  await page.goto("/?world=anas");
  await expect(
    page.getByRole("button", { name: "Contact", exact: true })
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect.poll(count).toBe(0);
  expect(relayRequests).toHaveLength(0);
  const previewVisible = () =>
    page.evaluate(() =>
      (
        window as Window & { isOrbitRelayVisible?: () => boolean }
      ).isOrbitRelayVisible?.()
    );
  let releaseModel!: () => void;
  const modelGate = new Promise<void>((resolve) => {
    releaseModel = resolve;
  });
  await page.route(
    "**/models/orbital-relay.glb",
    async (route) => {
      await modelGate;
      await route.continue();
    },
    { times: 1 }
  );
  for (let visit = 0; visit < 2; visit++) {
    await page.getByRole("button", { name: "Contact", exact: true }).click();
    if (visit === 0) {
      try {
        await expect.poll(() => relayRequests.length).toBe(1);
        expect(await previewVisible()).toBe(true);
      } finally {
        releaseModel();
      }
    }
    await expect(page.locator('[data-relay="docked"]')).toBeVisible({
      timeout: 10000,
    });
    await expect.poll(count).toBe(1);
    expect(await previewVisible()).toBe(false);
    await page.getByRole("button", { name: "Return to orbit" }).click();
    await expect.poll(count).toBe(0);
    expect(await previewVisible()).toBe(true);
  }
  expect(relayRequests).toHaveLength(1);
  await page.getByRole("button", { name: "Galaxy", exact: true }).click();
  await expect.poll(count).toBe(0);
});
test("planets enter their own systems and history returns to deep space", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("canvas[data-scene-ready]")).toHaveCount(1);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.locator(".world-beacon").first()).toBeVisible();
  const moonTextures = () =>
    page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((entry) =>
          new URL(entry.name).pathname.startsWith("/images/moon-")
        )
        .map((entry) => new URL(entry.name).pathname)
    );
  expect(await moonTextures()).toEqual([]);
  await page.getByRole("button", { name: "Select Anas Masti planet" }).click();
  await expect(page).toHaveURL(/world=anas/);
  await expect(page.getByRole("button", { name: /^Projects$/ })).toBeVisible();
  expect(await moonTextures()).toEqual(
    expect.arrayContaining(["/images/moon-projects.webp"])
  );
  expect(await moonTextures()).not.toContain("/images/moon-youtube.webp");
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
  await page.getByRole("button", { name: /^Projects$/ }).click();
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
  await expect(page.getByRole("button", { name: /^Projects$/ })).toBeFocused();
  await page.getByRole("button", { name: /^Skills$/ }).click();
  await expect(
    page.getByRole("region", { name: "Skills moon", exact: true })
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
  await expect(
    page.getByRole("region", { name: "Portfolio archive" }).getByRole("article")
  ).toHaveCount(2);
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
test("Escape closes the crate before leaving the Skills moon", async ({
  page,
}) => {
  await page.goto("/?world=anas");
  const canvas = page.locator("canvas[data-scene-ready]");
  await expect(canvas).toHaveCount(1);
  await canvas.evaluate((el) =>
    el.setAttribute("data-flight-canvas", "original")
  );
  await page.getByRole("button", { name: "Skills", exact: true }).click();
  await page.getByRole("button", { name: "Mobile development" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/view=skills/);
  await page.keyboard.press("Escape");
  await expect(page.locator(".universe")).toHaveAttribute(
    "data-flight",
    "returning"
  );
  await expect(
    page.locator('canvas[data-flight-canvas="original"]')
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Skills", exact: true })
  ).toBeFocused();
});
test("gameplay shows feed uploads and loads a privacy embed only after play", async ({
  page,
}) => {
  await page.route("**/api/youtube", (route) =>
    route.fulfill({
      json: {
        videos: [
          {
            id: "9ZOUHiRt_a8",
            title: "Latest gameplay upload",
            image: "/images/stray.jpg",
            detail: "Gameplay from the channel feed.",
          },
        ],
      },
    })
  );
  await page.goto("/?world=muzvn00");
  await page.getByRole("button", { name: /Gameplay/ }).click();
  await expect(
    page.getByRole("heading", { name: "Latest gameplay upload" })
  ).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.route("https://www.youtube-nocookie.com/**", (r) =>
    r.fulfill({ body: "Player test" })
  );
  await page
    .getByRole("button", { name: "Load player for Latest gameplay upload" })
    .click();
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/9ZOUHiRt_a8?rel=0"
  );
  await page
    .getByRole("button", { name: "Close Latest gameplay upload player" })
    .click();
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
  await page.getByRole("button", { name: "Projects", exact: true }).click();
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
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await expect(page.locator(".project-card")).toHaveCount(1);
});
for (const width of [360, 390, 768, 1440])
  test(`all routes fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/",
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
  await page.getByRole("button", { name: "Try Qeblah", exact: true }).click();
  await page.getByRole("button", { name: "React Native", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "React Native", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  const heading = page.getByRole("slider", { name: "Device heading" });
  await heading.focus();
  await heading.press("ArrowRight");
  await expect(heading).toHaveValue("46");
  await page.getByRole("button", { name: "Close skill details" }).click();
  await page.getByRole("button", { name: "Return to orbit" }).click();
  await page.getByRole("button", { name: /Contact/i }).click();
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Lovelace");
  await page.getByLabel("Email address").fill("ada@example.com");
  await page
    .getByLabel("Message", { exact: true })
    .fill("I have a question about the portfolio.");
  await page.getByRole("button", { name: /Add a phone number/ }).click();
  const phone = page.getByRole("textbox", { name: /Phone/ });
  await expect(phone).toBeFocused();
  await phone.fill("call me tomorrow");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(phone).toBeFocused();
  await expect(page.locator("#relay-phone-hint")).toBeVisible();
  await phone.fill("+212 612 345 678");
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue(
    "I have a question about the portfolio."
  );
  await expect(
    page.getByRole("button", { name: "Send message" })
  ).toBeVisible();
});

test("pausing inside a world preserves both planets on return and reload", async ({
  page,
}) => {
  await page.goto("/?world=anas");
  await page.getByRole("button", { name: /^Projects$/ }).click();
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
          ...["Third", "Fourth", "Fifth", "Sixth"].map((word) => ({
            title: `${word} signal`,
            link: `https://anasmasti.medium.com/${word.toLowerCase()}`,
            date: "Yesterday",
            image: "",
          })),
        ],
      },
    })
  );
  await page.goto("/?world=anas");
  await page.getByRole("button", { name: /Writing/ }).click();
  await expect(
    page.getByRole("heading", { name: "First signal" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Previous article" }).click();
  await expect(page.getByText("Article 6 of 6")).toBeVisible();
  await expect(page.locator(".frequency-scale i:last-child")).toHaveClass(
    "tuned"
  );
  await page.getByRole("button", { name: "Next article" }).click();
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

test("return flight yields to drag and planet surfaces remain selectable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/?world=anas");
  await page.getByRole("button", { name: /^Projects$/ }).click();
  await page.getByRole("button", { name: "Return to orbit" }).click();
  await page.getByRole("button", { name: "Galaxy", exact: true }).click();
  await page.mouse.move(550, 490);
  await page.mouse.down();
  await page.mouse.move(650, 490, { steps: 8 });
  await page.mouse.up();
  await expect(page).not.toHaveURL(/world=/);
  const planet = page.getByRole("button", { name: "Select Muzvn00 planet" });
  await expect(planet).toBeInViewport();
  // The surface sits directly above its projected label.
  await page.waitForTimeout(900);
  const label = await planet.boundingBox();
  if (!label) throw new Error("Planet label missing");
  await page.mouse.click(label.x + label.width / 2, label.y - 45);
  await expect(page).toHaveURL(/world=muzvn00/);
  await expect(
    page.getByRole("link", { name: "Browse the repo" })
  ).toHaveAttribute("href", "https://github.com/anasmasti/portfolio-next");
});

test("refresh never paints the old static planets while WebGL starts", async ({
  page,
}) => {
  const response = await page.request.get("/");
  expect(await response.text()).not.toContain('class="universe-fallback"');
  await page.goto("/");
  await expect(page.locator("canvas[data-scene-ready]")).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Select Anas Masti planet" })
  ).toBeVisible();
  await expect(page.locator(".universe-fallback")).toHaveCount(0);
});
test("browser history restores the destination and its orbit", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByLabel("Select Anas Masti planet").click();
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await expect(page).toHaveURL(/view=projects/);
  await page.reload();
  await expect(page.getByRole("region", { name: "Artifacts" })).toBeVisible();
  await page.goBack();
  await expect(page.locator(".universe")).toHaveAttribute(
    "data-destination",
    "galaxy"
  );
  await page.goForward();
  await expect(page.getByRole("region", { name: "Artifacts" })).toBeVisible();
  await page.getByLabel("Return to orbit").click();
  await expect(page).toHaveURL(/\?world=anas$/);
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
