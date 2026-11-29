# BITCH SLAP — phases

Each phase ships via a PR into `main` and is verified on the live site before the next starts.

## Phase 1 — Scaffold, deploy, Kevin, Wet Lettuce end to end
- Vite + TS + PixiJS v8 scaffold; GitHub Actions CI and Pages deploy.
- Ring, ropes, lights, crowd silhouette. Kevin with idle breathing and blinking.
- First-person right arm. Four buttons; only Wet Lettuce active, others "coming soon".
- Wet Lettuce: wind-up, contact, spring head reaction, synthesised sound, caption.
- Slap state machine (idle, windup, contact, hitstop, reaction, recovery) with input queueing.

**Done when**
- [ ] Live at https://malindupegasis-sl.github.io/bitch-slap/ and checked on the live link.
- [ ] Vitest state-machine tests pass (including queueing).
- [ ] Playwright in Chromium and WebKit at 390px wide, portrait and landscape: page loads, tapping the button triggers the slap, no console errors, no other-origin requests, draw calls < 15.
- [ ] List of what needs a real iPhone to check.

## Phase 2 — Photo upload and face mapping
- Pick/take a photo on device; in-browser face detection (MediaPipe WASM + model bundled in repo).
- Map the face onto Kevin's head as a deformable mesh (cheek wobble).

**Done when**
- [ ] Photo never leaves the device: no-other-origins test passes; no network requests carry image data; nothing persisted.
- [ ] Model and WASM served from our origin; CSP unchanged.
- [ ] Face lands on the head and wobbles on impact; works in portrait and landscape.
- [ ] Graceful fallback when no face is found.

## Phase 3 — Rest of the core four, juice and sound
- Karate Chop, Backhand of Disapproval, Windmill as new slap definitions.
- Effects: freeze frames, speed lines, slow-mo zoom, head spin, camera shake, particles.

**Done when**
- [ ] Each slap is a single definition file; no slap-specific branches in core.
- [ ] All four playable with distinct sound recipes and captions.
- [ ] Draw-call budget still < 15; tests still pass.

## Phase 4 — Slow-mo replay clip to share
- Record the last slap and play it back in slow motion; export a short video clip shareable on WhatsApp (Web Share API where available, download otherwise).

**Done when**
- [ ] Clip is generated on device and shares/downloads on iPhone and Android.
- [ ] No uploads; clip includes audio.

## Phase 5 — Unlockable slaps
The Fish, Duelling Glove, The Fake-Out, Grandma Pat, Flying Slipper, The Baguette, Rubber Arm, Sneeze Slap.

**Done when**
- [ ] Each is a definition file; unlock state stored locally (no photo data).
- [ ] Locked/unlocked UI works with keys and buttons.

## Phase 6 — Rounds and a face that fights back
- Rounds; opponent dodges the slap you overuse; Uno Reverse counter-slap; opponent looks more battered each round.

**Done when**
- [ ] Round flow start → end works; dodge logic unit-tested; damage visuals escalate per round.
