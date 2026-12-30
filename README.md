# ලක්දිව ප්‍රතිරාවය | Echoes of Lanka

**Discover the Echoes of Ancient Sri Lanka.**

A browser-based, mobile-first (9:16 portrait) 3D historical adventure game inspired by ancient **Anuradhapura, Sri Lanka**, built with **Three.js**, **TypeScript**, and **Vite**.

> **Historical Note / ඓතිහාසික සටහන**
> This game environment is an **artistic re-creation** inspired by Sri Lanka's ancient Anuradhapura architectural heritage — including the whitewashed *bubbulakara* stupa silhouette reminiscent of Ruwanwelisaya, monolithic granite pillared pavilions, semicircular moonstone (*sandakada pahana*) motifs, elephant-wall (*ath paura*) reliefs, and stepped *pokuna* bathing ponds. Individual stone placements, the stylized inscription pattern, the three collectible symbols, and the gate-seal puzzle are fictional gameplay elements and are **not** presented as historically verified archaeological reconstructions.

---

## Features

- **100% Web Browser Game** — Zero installation, zero APK or native wrapper. Optimized primarily for **Android mobile portrait browsers (9:16)** and playable on **desktop browsers**.
- **Sinhala-First Bilingual UI with Offline Fonts** — Complete Sinhala (`සිංහල`) interface with instant toggle to English (`EN`), styled with warm earth tones, antique gold accents, and locally bundled `Noto Sans Sinhala` (`400`/`600`/`700`) and `Noto Serif Sinhala` (`700`) `.woff2` subsets (~137 KB total) for accurate offline Sinhala conjunct shaping.
- **Playable Historical Explorers** — Choose between **රන්දික (Randika)** and **මධූෂා (Madhusha)**, modeled with clothing inspired by classical ancient Sri Lankan mural art (no modern clothing or accessories) and smoothly blended `idle`, `walk`, `run`, `jump`, and `interact` animations (continuous stride phase, velocity-aware jump pose, landing squash/rebound, and subtle head look-at).
- **Mission 01: සැඟවුණු ශිලා ලිපිය (The Lost Inscription)**
  1. Explore the ancient monastic precinct.
  2. Discover three hidden historical symbols: **Sun** (*සූර්ය*), **Lotus** (*නෙළුම්*), and **Wheel** (*චක්‍ර*).
  3. Read the ancient stone inscription (*සෙල් ලිපිය*).
  4. Solve the concentric 3-ring alignment puzzle.
  5. Unseal the northern stone gateway and enter the inner **Sacred Stupa Terrace**.
- **Mobile Multi-Touch Controls** — Left virtual joystick, right-side spring-damped camera drag, large safe-area-aware Jump / Run / Interact buttons with tactile feedback and double-fire debouncing, `lostpointercapture`/`visibilitychange` stuck-joystick recovery, and `TouchEvent` fallback. Full desktop keyboard (`WASD` / Arrow keys, `Shift`, `Space`, `E`, `Q`/`C`, mouse drag) is also supported.
- **Adaptive Performance & WebGL Safety** — FPS-monitoring `QualityManager` (`Auto`, `Low`, `Medium`, `High`), `InstancedMesh` grass/slabs/lotus pads, `PCFShadowMap` on `medium`, conservative DPR capping, throttled dirty-checked HUD updates, pre-allocated camera math vectors, and graceful `webglcontextlost` recovery with a manual reload fallback.
- **Procedural Web Audio Soundscape** — Zero external audio downloads; synthesized forest breeze, tropical birds, distance-reactive *pokuna* water ambience, stride-synced footsteps, interaction/gate SFX, and serene ambient music unlocked strictly after user interaction.
- **Checkpoints & Local Save** — Automatic `localStorage` saving (`echoes_of_lanka_save_v1`, with transparent migration from legacy `gateway_to_the_past_save_v1`) on checkpoints and `pagehide`/`visibilitychange`, plus Continue and Restart options.

---

## Project Architecture

```text
echoes-of-lanka/
├── index.html                        # Mobile-first safe-area viewport & inline SVG favicon
├── vite.config.ts                    # Relative base ('./') for GitHub Pages
├── .github/workflows/deploy.yml      # Automated GitHub Pages deployment
├── public/favicon.svg                # Stupa silhouette SVG icon
└── src/
    ├── main.ts                       # Local Fontsource Sinhala imports & bootstrap
    ├── core/GameApp.ts               # Main loop, smoothed camera, physics, WebGL recovery
    ├── engine/
    │   ├── QualityManager.ts         # Adaptive FPS-driven rendering tiers
    │   ├── TextureFactory.ts         # Procedural canvas textures (granite, moonstone, plaster…)
    │   └── WorldMath.ts              # Heightmap, water proximity, collision resolver
    ├── world/
    │   ├── AnuradhapuraWorld.ts      # Stupa, monastery, pokuna, Bo-tree, gate, flora, birds
    │   ├── Collectibles.ts           # Double-sided Sun/Lotus/Wheel symbols & inscription stele
    │   └── SkyAndAtmosphere.ts       # Golden-hour sky shader, clouds, dust motes
    ├── characters/
    │   └── ExplorerCharacter.ts      # Male & Female historical rigs + blended animations
    ├── controls/
    │   └── InputController.ts        # Multi-touch joystick, camera drag, TouchEvent fallback
    ├── audio/
    │   └── AudioManager.ts           # Procedural Web Audio soundscape & music
    ├── systems/
    │   ├── MissionManager.ts         # Mission 01 progression & compass waypoints
    │   └── SaveManager.ts            # localStorage checkpoints & legacy key migration
    ├── i18n/translations.ts          # Sinhala-first & English strings
    ├── ui/
    │   ├── Icons.ts                  # SVG historical symbols & HUD icons
    │   └── UIManager.ts              # Dirty-checked HUD, title, puzzle, pause, victory UI
    ├── styles/main.css               # Obsidian-and-gold portrait-first stylesheet
    └── types/game.ts                 # Shared TypeScript interfaces
```

---

## Installation & Development

Prerequisites: **Node.js 18+** (tested on Node 22) and `npm`.

```bash
git clone https://github.com/indrajithbandara/echoes-of-lanka.git
cd echoes-of-lanka
npm install
npm run dev
```

Open the local URL shown in your terminal (e.g., `http://localhost:5173`). To test on an Android device over the same Wi-Fi network, Vite binds to `--host` automatically.

---

## Production Build

```bash
npm run build
```

This runs strict TypeScript type checking (`tsc --noEmit`) followed by `vite build`, outputting static files into `dist/`. You can verify the production bundle locally with:

```bash
npm run preview
```

---

## GitHub Pages Deployment

The project is pre-configured with `base: './'` in `vite.config.ts` so it works cleanly on any GitHub Pages subpath (`https://indrajithbandara.github.io/echoes-of-lanka/`).

1. Push this repository to GitHub with default branch `main`.
2. In your GitHub repository settings, go to **Settings → Pages → Source** and select **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) will automatically build `dist/` and publish the live site on every push to `main`.

---

## Asset Credits & Historical References

- **3D Models & Textures**: 100% procedurally generated in code using Three.js geometries and the HTML5 offscreen Canvas API — no third-party copyrighted textures, models, or audio files are bundled.
- **Audio**: 100% synthesized in real time using the Web Audio API.
- **Typography**: Locally bundled open-source fonts via `@fontsource/noto-sans-sinhala` and `@fontsource/noto-serif-sinhala`.
- **Architectural Inspiration**: Inspired broadly by public archaeological knowledge of ancient Anuradhapura heritage (Ruwanwelisaya stupa proportions, *sandakada pahana* concentric stone motifs, *muragala*/*korawakgala* monastic entrances, *Kuttam Pokuna*-style stepped granite ponds, and classical Sri Lankan mural-era attire).
