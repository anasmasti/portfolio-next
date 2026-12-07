# Anas Masti × Muzvn00

A personal portfolio with two connected worlds: Anas Masti, Full-Stack JavaScript Engineer, and Muzvn00, gamer and creator.

## Local development

Use Node **26.13.1** (pinned in .nvmrc) and npm 11 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. To review the production build, run npm run build followed by npm start.

No hosting service, database, cloud build or paid asset is required. The delivered public assets are included; the local asset preparation scripts are optional.

## Structure

- `app/` defines routes, API handlers, and the contact server action.
- `components/shell/` owns the shared layout, identity, and motion preferences.
- `components/galaxy/` owns orbit navigation, the camera, and shared 3D rendering.
- `components/contact/` and `components/skills/` own their destination views, interaction state, and close-up 3D scenes.
- `components/projects/` owns the cards and catalog. `components/feeds/` presents Medium and YouTube content.
- `lib/catalog/` contains portfolio content. `lib/feeds/` handles upstream feeds. `lib/contact/` defines the contact contract.
- `services/contact/` owns server-side message delivery and rate limiting.
- `styles/` contains shared styles. Contact and Skills keep their styles alongside their components.
- tests: unit, contact interaction and Playwright browser coverage.

The identity query is world=anas or world=muzvn00. Anas is the default. Internal navigation preserves the choice, and explicit identity links override it. The server resolves the initial world before rendering; content also works without JavaScript.

The homepage loads the 3D galaxy on demand on desktop and mobile. Pausing motion renders the scene on demand so planet navigation still works. A hidden tab suspends rendering. Visitors who prefer reduced motion or lose WebGL access can reach the same destinations through static planet and satellite buttons.

## Contact configuration and release prerequisites

Copy .env.example to .env.local and configure the existing service with server-only CONTACT_API_URL, CONTACT_API_VERSION and CONTACT_API_KEY. The base and version concatenate in the same way as the old integration; the resulting contact endpoint must use HTTPS.

The previously tracked .env was migrated locally into ignored .env.local. **Rotate the previously exposed key at the existing service before publishing.** Removing it from current source does not remove Git history or old client bundles. No credentials were printed, revoked or changed remotely.

The form validates on the server, bounds input sizes, rejects the honeypot and uses a 10-second delivery timeout. The action returns generic errors and preserves failed submissions for retry. Success means the existing provider returned a successful HTTP response; live delivery was deliberately not exercised.

The form allows five attempts per normalized email per 15 minutes in each portfolio process. The companion portfolio-backend change uses its existing MongoDB database to cap delivery across all instances at 60 accepted submissions per quarter hour, regardless of sender address. Deploy the backend change to activate the shared limit. When it returns HTTP 429, the form keeps the draft and asks the visitor to try again later.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm audit
```

Start the local production server, then run:

```sh
npx playwright install chromium
npm run test:e2e
```

PLAYWRIGHT_CHROMIUM_EXECUTABLE can point to an existing compatible Chromium installation. The browser checks do not send real contact messages.

See VERIFICATION.md for measured results and limitations. Local screenshots and Lighthouse JSON are saved under ignored artifacts/.

## Assets and identity

Real app captures, project imagery and gameplay thumbnails are optimized locally. public/asset-provenance.json records their sources. The optional preparation script uses this computer’s sibling project folders. Preparation is not part of install or build.

Manrope and Cinzel are self-hosted with their SIL Open Font License notices in public/fonts. The Cinzel-based extruded wordmark with custom slashed numeric 00 is a **website adaptation**. The approved channel logo uses a separately licensed font and is unchanged; its geometry, movie and noncommercial font are not redistributed here.

The project catalog distinguishes public libraries, the VS Code theme and Codex skill from Google Play applications and professional experience. Inaccessible mobile source repositories are not presented as public source links. The old Hijaby listing uses the current ILM application ID and is not duplicated.

Gameplay and Writing read the public Muzvn00 YouTube feed and Anas Masti Medium feed on the server. Both feeds are cached for one hour and revalidated on demand. New public uploads and posts appear without a site rebuild. The YouTube thumbnails load from YouTube's image CDN, and privacy-enhanced players load only after activation. If the upload feed is unavailable, Gameplay shows the locally bundled featured videos. The site includes no autoplay, analytics, live GitHub statistics or visitor-time GitHub API dependency.

## Deployment

No deployment or remote push was performed. Keep local verification and batch one settled release when deployment is explicitly authorized. Review the contact prerequisites and existing provider/Git integration costs before any push that could trigger a hosted build.
