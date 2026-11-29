/** Pause everything (ticker + audio) when the tab/app is hidden; resume when visible. */
export function watchVisibility(onHide: () => void, onShow: () => void): void {
  let hidden = false;
  const hide = () => { if (!hidden) { hidden = true; onHide(); } };
  const show = () => { if (hidden) { hidden = false; onShow(); } };
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()));
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', () => { if (!document.hidden) show(); });
  window.addEventListener('blur', () => { if (document.hidden) hide(); });
}
