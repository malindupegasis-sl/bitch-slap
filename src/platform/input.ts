import { SLAPS } from '../slaps';

const KEYS: Record<string, number> = {
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
  Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3,
  KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3,
};

const ICONS = ['🥬', '🥋', '🧐', '🌀'];
const KEY_HINT = ['1 / A', '2 / S', '3 / D', '4 / F'];

/**
 * Builds the four HTML buttons and wires keys.
 * Buttons fire on pointerdown (no click delay, no double-tap zoom). The scroll/zoom lock lives on the
 * canvas only, so nothing here can swallow taps.
 */
export function setupInput(root: HTMLElement, onPress: (slot: number) => void, onGesture: () => void): HTMLButtonElement[] {
  const left = document.createElement('div');
  left.className = 'group left';
  const right = document.createElement('div');
  right.className = 'group right';
  const buttons: HTMLButtonElement[] = [];

  for (let slot = 0; slot < 4; slot++) {
    const def = SLAPS.find((s) => s.slot === slot)!;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'slap-btn';
    b.dataset.slot = String(slot);
    b.dataset.slap = def.id;
    if (def.comingSoon) {
      b.classList.add('soon');
      b.setAttribute('aria-disabled', 'true');
    }
    b.setAttribute('aria-label', def.comingSoon ? `${def.name} (coming soon)` : def.name);
    b.innerHTML =
      `<span class="icon" aria-hidden="true">${ICONS[slot]}</span>` +
      `<span class="name">${def.name}</span>` +
      (def.comingSoon ? `<span class="badge">coming soon</span>` : `<span class="key">${KEY_HINT[slot]}</span>`);

    const fire = () => {
      onGesture();
      b.classList.remove('pressed');
      void b.offsetWidth; // restart the press animation
      b.classList.add(def.comingSoon ? 'nope' : 'pressed');
      onPress(slot);
    };
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no focus ring, no emulated mouse events — the tap itself still counts
      fire();
    });
    // keyboard activation (Enter/Space on a focused button) arrives as a click with detail 0
    b.addEventListener('click', (e) => { if (e.detail === 0) fire(); });
    b.addEventListener('animationend', () => b.classList.remove('pressed', 'nope'));
    (slot < 2 ? left : right).appendChild(b);
    buttons.push(b);
  }
  root.append(left, right);

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const slot = KEYS[e.code];
    if (slot === undefined) return;
    e.preventDefault();
    onGesture();
    const b = buttons[slot];
    b.classList.remove('pressed', 'nope');
    void b.offsetWidth;
    b.classList.add(b.classList.contains('soon') ? 'nope' : 'pressed');
    onPress(slot);
  });

  // Audio unlock: iOS historically only unlocks on touchend/click, so try on every gesture type.
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
    window.addEventListener(type, onGesture, { capture: true, passive: true });
  }
  return buttons;
}

/** Stop page scroll / pinch zoom without touching taps. */
export function lockPageGestures(): void {
  // iOS pinch-zoom
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }
  // rubber-band scroll; touchmove never cancels a tap's pointerdown
  // (elements marked data-scroll, like the face strip, may still scroll sideways)
  document.addEventListener('touchmove', (e) => {
    const t = e.target as Element | null;
    if (e.touches.length === 1 && t?.closest?.('[data-scroll]')) return;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
}
