# Cosmic Crusader — Solar Portfolio

An interactive, explorable 3D portfolio for Cosmic Crusader. Visitors can pilot a procedural scout ship through a miniature solar system or use the conventional menu and complete 2D fallback.

Production domain: `https://portfolio.mycosmic.dev/`

## Stack

- Vite multi-page static build
- Strict TypeScript
- Modular vanilla Three.js
- Three.js native postprocessing (`EffectComposer`, restrained bloom, vignette)
- Semantic HTML/CSS overlays for HUD, dialogs, mobile controls, and fallback content
- Vitest and ESLint
- GitHub Pages deployment through GitHub Actions

No server, database, VPS, runtime scraping, external 3D model, texture pack, or audio file is required.

## Local development

Requirements: Node.js 22 or newer and npm.

```bash
npm ci
npm run dev
```

The development server uses `http://127.0.0.1:4173/`.

Useful commands:

```bash
npm run check     # TypeScript + ESLint
npm test          # Unit tests
npm run build     # Production build in dist/
npm run preview   # Preview dist/ on 127.0.0.1:4174
```

## Controls

Desktop:

- `W` / `S`: forward and reverse thrust
- `A` / `D`: yaw
- Mouse: steer while pointer lock is active
- Arrow up/down: pitch without a mouse
- `Q` / `E`: roll; near an inspectable object, `E` inspects instead
- `Shift`: boost
- `Space`: brake
- `F`: chase/cockpit camera
- `Enter` or nearby `E`: inspect
- `M`: solar-system map
- `R`: reset the ship
- `Esc`: release pointer lock or close the active surface

Touch:

- Virtual joystick for thrust and yaw
- Drag the scene to steer
- Large Boost, Brake, Inspect, Camera, and Map controls
- Guided mode is enabled by default on coarse-pointer devices

## Content

Verified portfolio content lives in [`src/data/portfolio.ts`](src/data/portfolio.ts). It contains the real biography, team links, three projects, two achievements, current writing state, contact links, and presentation-safe destination coordinates.

The project never scrapes the live site at runtime. Vite injects the structured data into the production HTML during the build so crawlers, no-JavaScript visitors, and the 2D fallback receive the important text directly.

To add a future post:

1. Add a real static post route.
2. Add its verified title, date, description, and URL to `portfolio.posts`.
3. Run `npm run check`, `npm test`, and `npm run build`.

The posts list and writing panel update from that data automatically.

## Architecture

- `src/core/`: app orchestration, settings, shared types
- `src/scene/`: renderer, procedural world, stars, ship
- `src/shaders/`: solar/atmosphere and postprocessing shaders
- `src/systems/`: input, flight, proximity, quality, pure math
- `src/ui/`: HUD, radar markers, dialogs, menu/map/settings, touch controls
- `src/audio/`: muted-by-default procedural Web Audio
- `src/styles/`: game UI, fallback, and posts styling
- `src/tests/`: content, quality, and proximity tests
- `public/`: custom domain, robots policy, sitemap, manifest, social image

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for system boundaries and frame order.

## Accessibility and fallback

- Semantic portfolio content is present in built HTML.
- All important sections have direct links and menu access.
- Native modal dialogs trap focus; focus returns when they close.
- Visible keyboard focus, high-contrast mode, reduced motion, reduced camera movement, and postprocessing disable controls are available.
- WebGL failure, slow initialization, or a visitor preference can switch to the complete 2D portfolio.
- The posts page remains an independently usable normal web page.

## Performance

Low, Medium, High, and Auto presets control pixel ratio, particle counts, asteroid instances, and postprocessing. Auto considers viewport size, pointer type, device pixel ratio, CPU concurrency, and sampled frame rate. Animation work pauses while the tab is hidden, repeating objects are buffered/instanced, and the Three.js application is lazy-loaded after the HTML/CSS shell.

## GitHub Pages deployment — no VPS required

The workflow in `.github/workflows/deploy.yml` checks, tests, builds, and deploys `dist/` to GitHub Pages.

Repository setup:

1. Push this project to `CosmicCrusader23/cosmic`.
2. In GitHub: **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Set the custom domain in GitHub Pages to `portfolio.mycosmic.dev`.
4. In Cloudflare create:
   - Type: `CNAME`
   - Name: `portfolio`
   - Target: `CosmicCrusader23.github.io`
   - Proxy status: **DNS only** initially
   - TTL: `Auto`
5. Wait for GitHub to provision the certificate, then enable **Enforce HTTPS**.

The built artifact includes `public/CNAME`, which contains `portfolio.mycosmic.dev`. The DNS target must not include the repository name.

## Assets

Runtime 3D art and audio are procedural and source-authored. All external software/font sources and the generated social preview are documented in [`ASSET_CREDITS.md`](ASSET_CREDITS.md).
