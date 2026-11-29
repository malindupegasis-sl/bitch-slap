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
