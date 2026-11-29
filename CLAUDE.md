# BITCH SLAP — project rules

Read this first. PLAN.md has the phases; PROGRESS.md is the live checklist (tick items and commit as you go so a new session can pick up).

## Product
A first-person comedy slapping game for phones. An opponent faces the camera in a simple boxing ring; the player's right arm comes in from bottom-right. Each button is a different slap. The comedy is in the animation: the wind-up, the impact, and how hard the face reacts. Simple game, very polished feel. Later phases let the player put a friend's photo face on the character.

Default opponent: **Kevin** — round head, smug, punchable resting face (half-lidded eyes, one raised brow, smirk), tracksuit.

## Art direction
- Original character design only: chunky, toy-like, big round head, small body, simple shapes, soft shading.
- Do NOT copy Nintendo Miis or any existing character. No Nintendo/Wii names or assets anywhere (code, comments, docs, assets).
- Generic ring with ropes, bright lights, simple cartoon crowd in silhouette.
- Portrait-first for phones; must also work in landscape and on desktop.

## Tech
- Vite + TypeScript + PixiJS v8 (WebGL renderer forced; no WebGPU).
- Vite `base` is `/bitch-slap/` (GitHub Pages; the page loads blank otherwise).
- Hosting: GitHub Pages via `.github/workflows/deploy.yml` on every push to `main`. PRs run `.github/workflows/ci.yml`.
- `src/core/` is pure TS (no Pixi, no DOM) and unit-tested with Vitest.

## Slaps are data
Each slap is ONE file in `src/slaps/` exporting a `SlapDefinition` (see `src/core/types.ts`), registered in `src/slaps/index.ts`. A definition holds: wind-up duration, contact frame, hit-stop length, impact strength and direction, head reaction preset, camera shake, sound recipe, caption. New slaps = new entries, not new code paths. If a slap needs a new kind of behaviour, add a generic, data-driven option to the schema.

## Animation rules
- Head reactions use spring physics (offset, rotation, squash/stretch) — never canned keyframes.
- Springs step at a fixed timestep so feel is frame-rate independent.

## Controls
- Four big HTML buttons along the bottom (portrait: one row; landscape: two bottom-left, two bottom-right). Keys 1–4 and A S D F on desktop.
- Buttons fire on `pointerdown`. Press during a slap queues ONE slap; a newer press replaces the queued one (latest wins). Never drop input.
- The scroll/zoom lock (`touch-action: none`) lives on the canvas only. Buttons use `touch-action: manipulation`. Nothing that prevents scrolling may swallow button taps.

## Sound
- All effects synthesised with Web Audio. No sound files.
- ONE AudioContext, unlocked on the first tap (iPhone Safari breaks otherwise).
- Sound must play with the iPhone silent switch on: set `navigator.audioSession.type = 'playback'` where supported.

## Performance (lesson from the last game)
- Test as if on an iPhone. Budget: **under 15 draw calls per frame**, enforced by a Playwright test.
- Build vector shapes once and bake them to textures; animate transforms only. Never rebuild Graphics per frame. Never create display objects per frame.
- `?debug` shows FPS and draw calls.

## Platform (WebKit)
- Handle resize and rotation properly: use `visualViewport`, re-measure after `orientationchange` with a delay, use `100dvh`.
- When the tab/app is hidden, pause everything: stop the ticker and suspend the AudioContext.

## PRIVACY — non-negotiable (applies from Phase 2, structured now)
- Uploaded photos never leave the device. No uploads, no analytics, no storing the photo (no localStorage/IndexedDB of images).
- Face detection runs in the browser. Model and WASM files are bundled in the repo and served from our own origin — never from a CDN.
- Photo handling lives in `src/privacy/`; nothing else touches raw image data.
- **Content-Security-Policy** (meta tag in `index.html`) must keep blocking every other origin:
  `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`
  `'wasm-unsafe-eval'` and `worker-src 'self' blob:` exist for MediaPipe WASM in Phase 2. **Later phases must not loosen this policy** (no added origins, no `'unsafe-eval'`, no `*`). If something seems to need it, bundle the file instead.
- A Playwright test fails if the page requests any other origin. Keep it.
- Fonts are bundled, never Google Fonts.

## Workflow
- Each phase: branch → PR into `main` → CI green → merge → verify the live site → STOP and give the user a short phone-test list.
- Keep PROGRESS.md current and commit often.

## Commands
- `npm run dev` — local dev server
- `npm test` — Vitest unit tests (state machine, queue, springs)
- `npm run build` — type-check + production build into `dist/`
- `npm run e2e` — Playwright (Chromium locally; add `PW_WEBKIT=1` for WebKit; CI always runs both). Uses `vite preview`, so build first.
- Test hook: `window.__BS__` (state, history, impacts, expression, drawCalls, running). Keep it — the e2e tests depend on it.
- Headless browsers render WebGL in software, so e2e runs at 1× pixel density. Frame-rate numbers from CI are not real-device numbers.
