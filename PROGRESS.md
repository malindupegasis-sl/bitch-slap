# PROGRESS — Phase 1

Branch: `claude/phase-1` (merged), follow-up `claude/phase-1-followup`

- [x] Initial commit on main (README, .gitignore)
- [x] CLAUDE.md, PLAN.md, PROGRESS.md
- [x] Vite + TS + PixiJS scaffold, base `/bitch-slap/`, CSP
- [x] core: types, spring, slap state machine + input queue
- [x] Vitest tests for state machine, queue, spring
- [x] slaps: Wet Lettuce definition + coming-soon stubs + registry
- [x] render: ring, ropes, lights, crowd (baked)
- [x] render: Kevin rig (baked parts), idle breathing + blinking, expressions
- [x] render: first-person right arm + Wet Lettuce wind-up
- [x] HTML buttons (pointerdown), keys 1-4 / ASDF, portrait + landscape layout
- [x] audio: single AudioContext, unlock on first tap, silent-switch playback, Wet Lettuce recipe
- [x] caption
- [x] platform: resize/rotation, visibility pause, debug overlay
- [x] Playwright: load, slap, no console errors, no other origins, draw calls < 15 (390px portrait + landscape)
- [x] CI workflow (PR) + deploy workflow (main)
- [x] PR opened (https://github.com/malindupegasis-sl/bitch-slap/pull/1), CI green, merged
- [x] Live site verified: 38/38 Playwright checks pass against the live URL (Chromium + WebKit, 390px portrait + landscape); draw calls max 1

Notes for the next session:
- First deploy failed until Pages was (re)enabled in Settings → Pages → Source: GitHub Actions.
- `npm run e2e:live` runs the e2e suite against the deployed site.
- Locally, WebKit lives in /home/user/pw-webkit (not committed); CI installs it itself.

# Phase 1 status: DONE. Waiting for the user's phone test before Phase 2.


# PROGRESS — Phase 2 (photo upload + face mapping)

Branch: `claude/phase-2`

- [x] Test fixtures: PD/CC0 portraits (NASA etc.), light→dark skin, group, side angle, no-face; tests/fixtures/LICENSES.md
- [x] MediaPipe wasm + face_landmarker.task in public/mediapipe/ with licence; loader works under CSP
- [x] core: downscale, faceChoice, crop limits, faceAlign, skin (median, highlights/shadows rejected) + unit tests
- [x] privacy: photo pick/decode/downscale, lazy detector (load on Upload tap), face prep (crop, toon pass that keeps dark skin rich, feather), memory-only
- [x] UI: start screen (Upload / Skip), "warming up the slap…" loader, face picker for groups, manual crop (drag/pinch/wheel), New face button
- [x] render: photo face MeshPlane (batched), Kevin re-tinted head/ears/neck/hands, quiff layer above face
- [x] Wet Lettuce on photo: cheek ripple from impact, droop, slow-blink overlay at eye landmarks
- [x] Playwright: upload → face → slap, group switch, manual crop, Skip, New face, no requests after photo, no storage, draw calls
- [x] Screenshots sent (front light, front dark, group+switcher, side angle, manual crop; rest + contact) — wait for OK
- [x] PR (https://github.com/malindupegasis-sl/bitch-slap/pull/3), CI green, merged, deployed; `npm run e2e:live` 62 passed (2 skipped: Chromium-only perf test on WebKit)

Phase 2 notes:
- Detector loads on the Upload tap (all same-origin). e2e proves choosing the photo triggers zero requests once warm-up is done; picking sooner shows "Warming up the slap…".
- Feeding MediaPipe a blob: wasm URL would need `blob:` in connect-src — rejected, CSP stays as is.
- Photo face = MeshPlane with geometry.batchMode='batch' → photo mode still renders in 1 draw call.
- Wikimedia API is heavily rate-limited from the cloud container's shared IP; fetch fixtures slowly (see tests/fixtures/LICENSES.md for sources).
- Group photos: short-range detector misses small faces, so a second pass scans overlapping tiles (≤12) when no/only small faces are found. 2009 class photo: 14/14 faces.
- Skin tint: per-channel median of cheek pixels after the toon pass, 25% brightest/darkest dropped; shades made by scaling brightness (keeps hue on dark skin).
- Manual crops sit at 0.8 scale so the circle (which includes background) stays inside the head.
- Live download on first Upload: wasm 4.2 MB gzipped (14.7 MB raw) + model 3.8 MB.

# Phase 2 status: DONE. Waiting for the user's iPhone test before Phase 3.
