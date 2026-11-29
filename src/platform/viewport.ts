/**
 * Robust viewport measuring for WebKit.
 * iOS reports stale sizes right after rotation and while the toolbar animates, so we measure the
 * fixed full-screen container (100dvh) and re-measure a few times after orientation changes.
 */
export function watchViewport(el: HTMLElement, onChange: (w: number, h: number) => void): void {
  let lastW = 0, lastH = 0, raf = 0;
  const measure = () => {
    raf = 0;
    const r = el.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (w > 0 && h > 0 && (w !== lastW || h !== lastH)) {
      lastW = w; lastH = h;
      onChange(w, h);
    }
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(measure); };
  const burst = () => { for (const ms of [0, 60, 150, 300, 600, 1000]) setTimeout(schedule, ms); };

  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', burst);
  screen.orientation?.addEventListener?.('change', burst);
  window.addEventListener('pageshow', burst);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(el);
  measure();
}
