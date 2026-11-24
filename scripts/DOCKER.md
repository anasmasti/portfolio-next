# Docker tooling for the portfolio

The local tool image contains Node 26, Python, FFmpeg, Chromium and Mesa software Vulkan. Build it with:

```powershell
docker build -t portfolio-local-tools -f scripts/Dockerfile.tools .
```

Linux dependencies and Next build output use separate named volumes (`portfolio-worlds-node-modules`, `portfolio-worlds-next`) so they do not overwrite Windows dependencies. The running local preview container is `portfolio-worlds-preview`, bound only to `127.0.0.1:3000`.

Browser checks use `PLAYWRIGHT_BASE_URL=http://host.docker.internal:3000` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium`. The Playwright configuration enables Mesa-backed Vulkan on Linux. `scripts/check-worlds.mjs` captures project fronts/backs, skills and contact at desktop and phone widths and reports browser errors. Artifacts are ignored by Git.

These are local development containers, not a deployment setup. Stop the preview with `docker stop portfolio-worlds-preview`; resume it with `docker start portfolio-worlds-preview`. No cloud service is involved.
