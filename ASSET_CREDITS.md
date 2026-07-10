# Asset Credits

## Original procedural runtime work

The following assets are source-authored in this repository and created at runtime without downloaded models, textures, or audio files:

- Low-poly scout spacecraft, cockpit, wings, engines, navigation lights, and trails
- Sun, five destination bodies, project moons, achievement beacons, archive rings, and communications station
- Star layers, asteroid instances, nebula canvas textures, shooting stars, orbital lines, and solar flares
- Solar surface, atmosphere/rim, bloom, vignette, scan, radar, reticle, and holographic interface effects
- Engine hum and interface tones produced with the Web Audio API
- Compass-style inline favicon and code-native HUD symbols

Source locations: `src/scene/`, `src/shaders/`, `src/audio/`, and `src/styles/`.

## Runtime software

### Three.js

- Use: WebGL renderer, scene graph, geometry, materials, math, cameras, and native postprocessing utilities
- Project: <https://threejs.org/>
- Source: <https://github.com/mrdoob/three.js>
- License: MIT
- Installed version: see `package-lock.json`

## Fonts

The site requests these fonts through Google Fonts and includes robust system fallbacks:

### Orbitron

- Use: display titles and brand lockup
- Source: <https://fonts.google.com/specimen/Orbitron>
- License: SIL Open Font License 1.1

### Oxanium

- Use: body copy and readable interface text
- Source: <https://fonts.google.com/specimen/Oxanium>
- License: SIL Open Font License 1.1

### IBM Plex Mono

- Use: telemetry, labels, controls, and technical metadata
- Source: <https://github.com/IBM/plex>
- License: SIL Open Font License 1.1

## Generated images

### Public social preview

- Runtime path: `public/og-image.png`
- Use: Open Graph and Twitter/X social preview
- Created specifically for this portfolio with OpenAI image generation on 10 July 2026
- External source asset: none
- Terms: <https://openai.com/policies/terms-of-use/>

### Design references

The following OpenAI-generated images are retained as documentation-only visual specifications and are not loaded by the website:

- `docs/design/concept-desktop.png`
- `docs/design/concept-panel.png`
- `docs/design/concept-mobile.png`

They guided composition, palette, typography, HUD density, panel anatomy, and responsive controls. The runtime recreates the direction through HTML, CSS, geometry, particles, and shaders rather than embedding the concepts.

## External media inventory

- External 3D models: none
- External textures/environment maps: none
- External sound/music files: none
- External project screenshots: none
- Stock imagery: none

Add future assets here before shipping them, including creator, direct source, exact license, attribution, modifications, and redistribution terms.
