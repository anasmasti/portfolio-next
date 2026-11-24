# Pause, writing, and planet-led destinations — 21 November 2026

Pause now retains the WebGL scene using demand rendering instead of unmounting it. Camera navigation snaps to the new framing while paused; reduced-motion preference and context-loss still use accessible static navigation. Regression checks cover pausing inside a destination, returning to the overview, both planet labels, reload persistence and resuming. A separate screenshot comparison confirmed identical paused canvas frames.

Restored Medium through a Writing satellite with a frequency-tuner interface, next/previous articles, real external article links, loading, retry and unavailable-feed fallback. The existing server RSS endpoint returned five real articles. Browser tests mock success and failure separately.

Destination camera travel now keeps an enlarged planet visible behind the content, with different framing for contact and other destinations. Removed the large project/skills slogan headings. Supplied reference video was inspected through Docker FFmpeg contact-sheet extraction; no reference artwork was copied into the site.

Docker lint, 11 unit/UI tests and production build passed. Local desktop/mobile captures were inspected. No cloud build, push, deployment, or live contact submission.
# Destination worlds revision — 21 November 2026

Replaced boxed modal destinations with full-screen environments. Projects use a portrait flip-card deck with tilt, browsing and category filtering; skills use an animated selectable network; contact has a reactive courier bot and form progress. Gameplay has a separate cinematic entrance. Background navigation becomes inert while exploring; Escape returns focus without scrolling. Satellite labels stay stationary while their geometry floats.

Verification ran locally in Docker: production build, lint, and 11 unit/UI tests passed. Chromium/Mesa exercised the WebGL scene, transitions, project deck, skills pulse, bot reaction, reduced motion, context loss, keyboard return and mobile navigation. Contact submission is mocked in unit tests; no live delivery was attempted. Desktop and phone screenshots are in ignored artifacts/world-*.png. No cloud build, deployment or push.

Earlier sections below are historical; the current UI has no modal dialogs. Previous Lighthouse scores do not measure this revision.
# Interactive galaxy revision — 20 November 2026

The homepage is now a full-viewport Three.js universe. The old header navigation, identity switch, footer, and scrolling home sections have been removed. Two shader-rendered planets provide entry points; selecting one animates the camera into its system. Satellites open native modal dialogs for project flip cards, skill constellations, contact, and gameplay. Direct content routes remain available with a return-to-galaxy link.

- Drag orbit, wheel/pinch zoom, explicit zoom buttons, and responsive camera framing.
- Spiral nebula shader, star layers, shaded rotating planets, atmosphere, and Muzvn00 rings.
- On-demand content imports, capped pixel ratio, rendering paused behind dialogs and in hidden tabs.
- Keyboard-accessible planet/satellite buttons, native dialog focus containment, Escape dismissal, focus return, and functional reduced-motion / WebGL-loss / no-JavaScript alternatives.
- Local production build, ESLint, 11 unit/UI tests, and 14 browser tests passed. Browser tests exercise both systems, history, real camera interaction, in-galaxy dialogs, flipping/filtering, embeds, direct-route evidence links, 360/390/768/1440px layouts, and fallbacks.
- Inspected desktop overview, focused orbit, project dialog, and mobile screenshots under ignored artifacts/universe-*.png. Reproduce with scripts/check-universe.mjs.
- No production deployment, push, purchase, or live contact submission. Earlier Lighthouse numbers below are historical and do not measure this new interactive scene. Physical-device GPU performance and real contact delivery have not been measured in this revision.

## Historical verification of earlier iterations

The notes below describe earlier designs and are retained as history; superseded visual and navigation descriptions do not describe the current homepage.
# Verification — 20 November 2026

The portfolio is implemented in this checkout and the production preview is running at http://127.0.0.1:3000. No push, deployment, hosted build, purchase or live contact message was performed.

## Delivered behavior

- Anas/Muzvn00 worlds with shareable identity queries, normal history, a dimensional seam transition and layered identity typography.
- Server-rendered content, including the selected identity with JavaScript disabled.
- Original reflective Three.js portal, extruded Cinzel website wordmark with slashed numeric zeros, water rings, adaptive resolution and one scene host.
- Mobile/tablet opt-in 3D, saved motion preference, reduced-motion support, offscreen/background pause and WebGL-loss fallback.
- Eleven catalog entries: all seven supplied independent projects and four existing professional/archive entries. ILM replaces the old Hijaby listing rather than duplicating its application ID.
- Accessible capability map and supporting project links; no unconfirmed AI skills.
- YouTube page and home teaser with the two verified video titles and click-to-load privacy-enhanced players.
- Redesigned contact form, social destinations and Discord copy action; messages survive validation, provider and network failures.
- Server-only contact transport, bounded inputs/body, honeypot, timeout, generic errors, supplementary rate limit and security headers.
- Current sitemap, canonical metadata, locally optimized real project captures and self-hosted licensed fonts.

## Toolchain

| Component         | Verified version |
| ----------------- | ---------------- |
| Node.js           | 26.13.1          |
| npm               | 11.20.0          |
| Next.js           | 16.4.6           |
| React / React DOM | 19.3.1           |
| Three.js          | 0.187.0          |
| React Three Fiber | 9.8.2            |
| Drei              | 10.7.9           |
| Motion            | 14.14.0          |
| Playwright        | 1.65.1           |
| Vitest            | 5.1.1            |

Node was run from a local portable installation; the computer's existing Node installation was not globally switched. Dependencies are pinned in package.json and package-lock.json. CI now uses the pinned Node version, npm and the local verification commands; it was not triggered remotely.

## Checks

| Check                      | Result                                                                   |
| -------------------------- | ------------------------------------------------------------------------ |
| Production build           | Passed                                                                   |
| TypeScript strict checking | Passed                                                                   |
| ESLint                     | Passed, no warnings                                                      |
| Vitest                     | 11 passed across 3 files                                                 |
| Playwright                 | 13 passed                                                                |
| npm audit                  | 0 vulnerabilities, including development dependencies                    |
| Client credential scan     | Configured delivery key absent from all 20 inspected public build assets |
| Ignored environment        | .env.local confirmed ignored by Git                                      |
| Screenshot browser log     | No page errors or console errors observed                                |

Browser scenarios cover identity switching and history, direct identity rendering without JavaScript, category counts, skill evidence hashes, deferred YouTube loading/closing, mobile navigation, reduced motion, explicit mobile 3D, persistent disabled motion and simulated WebGL loss. Every route was checked for horizontal overflow at 360, 390, 768 and 1440 px.

Contact tests use mocks and cover normalization, file-valued input, missing/malformed/oversized input, honeypot, limiting, successful delivery, provider error redaction, pending UI, failed-message retention and rejected network actions. No real message was sent.

## Performance

Final production-home-page Lighthouse 13.6.0 run on local Windows Chromium 156, with the default simulated mobile device/network/CPU settings and a cold browser profile. No competing browser test or screenshot run was active during measurement.

| Metric                   | Result |
| ------------------------ | ------ |
| Performance              | 100    |
| Accessibility            | 100    |
| Best practices           | 100    |
| SEO                      | 100    |
| Largest Contentful Paint | 0.8 s  |
| Cumulative Layout Shift  | 0      |
| Total Blocking Time      | 30 ms  |

These are lab measurements for the home page, not field Core Web Vitals or proof of complete accessibility conformance. Mobile initial load deliberately excludes the optional 3D scene. Desktop rendering and user-activated 3D have additional GPU and bundle costs. Reflection resolution is 256, environmental lighting is generated locally at 128 resolution, and device pixel ratio is capped at 1.25 with a 1.0 fallback. Fonts use compressed variable WOFF2; the primary font is preloaded. Scene code stays behind a dynamic import, and no external HDRI/model request is required.

Raw results: artifacts/lighthouse-mobile.json. Screenshots: artifacts/screenshots/home-desktop.png, home-anas.png, home-muzvn00.png, home-mobile.png, projects.png, skills.png, contact.png and youtube.png. Artifacts are local and Git-ignored; reuse them for review rather than deploying a preview.

## Release prerequisites and limits

1. Rotate the formerly public contact API key at its existing service, then configure the replacement through server-only CONTACT*API*\* variables. The old tracked .env is removed from the current source but its history and previous deployments are not erased. The original values were migrated only into ignored .env.local and were not printed.
2. Verify live delivery separately. Local tests prove the transport and UI behavior with mocks; they do not establish that the existing remote provider is operational or delivers email to an inbox.
3. Confirm durable abuse limits at the existing delivery service or reverse proxy. The added email-based in-memory guard is bounded but resets per process and does not enforce limits across multiple hosting instances.
4. Review deployment costs and automatic build triggers before any authorized future push. No provider setting or CI protection was disabled.
5. External destination availability and future marketplace/publication state can change. Source-only tools are not advertised with unverified npm/marketplace install links. The three mobile repositories returned 404 during planning, so their cards use their public Google Play destinations.

The original channel brand assets and noncommercial Blood Crow font are unchanged and not shipped with the website. This website's Cinzel adaptation is separate and retains its SIL Open Font License. No full water-writing intro was added or claimed; the delivered website enhancement is a live reflective portal and stationary extruded name.
