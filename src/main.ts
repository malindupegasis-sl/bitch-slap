import 'pixi.js/unsafe-eval'; // Pixi without eval/new Function — required by our CSP
import '@fontsource/luckiest-guy/400.css';
import './style.css';
import { Application, UPDATE_PRIORITY } from 'pixi.js';
import { Game } from './game/Game';
import { BG_COLOR } from './render/ring';
import { slapInSlot } from './slaps';
import { audio } from './audio/audio';
import { watchViewport } from './platform/viewport';
import { watchVisibility } from './platform/visibility';
import { setupInput, lockPageGestures } from './platform/input';
import { DrawCallCounter, debugOverlay } from './platform/debug';
import type { SlapState } from './core/types';
import { PhotoFlow, type FaceInfo, type Screen } from './privacy/flow';
import { isReady as detectorReady } from './privacy/detector';
import type { Circle } from './core/crop';

declare global {
  interface Window {
    /** Read-only-ish hook for tests and debugging. */
    __BS__?: {
      ready: boolean;
      state: () => SlapState;
      history: () => SlapState[];
      impacts: () => number;
      expression: () => string;
      drawCalls: () => { last: number; max: number; frames: number };
      resetDrawCalls: () => void;
      audioState: () => string;
      running: () => boolean;
      screen: () => Screen;
      face: () => FaceInfo;
      cropCircle: () => Circle;
      setCropCircle: (c: Circle) => void;
      detectorReady: () => boolean;
      /** tests/screenshots: hold the current frame */
      freeze: (on: boolean) => void;
    };
  }
}

async function boot() {
  const stageEl = document.getElementById('stage')!;
  const controlsEl = document.getElementById('controls')!;
  lockPageGestures();

  // Make sure the caption font is ready before any Text rasterises.
  try { await Promise.race([document.fonts.load('64px "Luckiest Guy"'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* fall back */ }

  const app = new Application();
  await app.init({
    preference: 'webgl', // WebGPU on iOS is not reliable yet
    background: BG_COLOR,
    antialias: false, // everything is pre-baked sprites; MSAA would only cost fill-rate
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    powerPreference: 'high-performance',
    width: stageEl.clientWidth || window.innerWidth,
    height: stageEl.clientHeight || window.innerHeight,
  });
  stageEl.appendChild(app.canvas);

  const counter = new DrawCallCounter(app);
  const game = new Game();
  app.stage.addChild(game.stage);

  app.ticker.maxFPS = 0;
  app.ticker.add((t) => game.update(t.deltaMS));
  // runs after Pixi's render (LOW) — closes the draw-call frame
  app.ticker.add(() => counter.endFrame(), undefined, UPDATE_PRIORITY.UTILITY);

  const flow = new PhotoFlow({
    setFace: (f) => game.kevin.setFace(f),
    onScreen: () => {
      // re-layout: the button bar appears/disappears with the play screen
      requestAnimationFrame(() => doLayout(stageEl.clientWidth, stageEl.clientHeight));
    },
  });

  const buttons = setupInput(
    controlsEl,
    (slot) => { if (flow.screen !== 'play') return; const s = slapInSlot(slot); if (s) game.press(s.id); },
    () => audio.unlock(),
  );

  function doLayout(w: number, h: number) {
    app.renderer.resize(w, h);
    const portrait = h >= w;
    const bar = portrait ? (controlsEl.getBoundingClientRect().height || 116) : 0;
    game.layout({ width: w, height: h, portrait, bottomInset: bar });
  }
  watchViewport(stageEl, doLayout);
  void buttons;

  watchVisibility(
    () => { app.ticker.stop(); audio.suspend(); },
    () => { app.ticker.start(); audio.resume(); },
  );

  if (new URLSearchParams(location.search).has('debug')) debugOverlay(counter, app);

  window.__BS__ = {
    ready: true,
    state: () => game.machine.state,
    history: () => [...game.history],
    impacts: () => game.impacts,
    expression: () => game.kevin.currentExpression,
    drawCalls: () => ({ last: counter.last, max: counter.max, frames: counter.frames }),
    resetDrawCalls: () => counter.resetMax(),
    audioState: () => audio.state,
    running: () => app.ticker.started,
    screen: () => flow.screen,
    face: () => flow.faceInfo(),
    cropCircle: () => flow.cropCircle(),
    setCropCircle: (c) => flow.setCropCircle(c),
    detectorReady,
    freeze: (on) => (on ? app.ticker.stop() : app.ticker.start()),
  };
}

boot().catch((err) => {
  console.error(err);
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center;font:16px system-ui;color:#fff';
  el.textContent = 'This browser could not start the game (WebGL needed).';
  document.body.appendChild(el);
});
