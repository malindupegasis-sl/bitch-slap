/**
 * PRIVACY BOUNDARY (Phase 2+).
 *
 * All handling of user photos lives in this folder and nowhere else.
 *
 * Rules (non-negotiable — see CLAUDE.md):
 * - Photos never leave the device. No fetch/XHR/WebSocket/sendBeacon with image data. No analytics.
 * - Photos are never persisted (no localStorage, IndexedDB, Cache API, cookies). Memory only;
 *   release object URLs and bitmaps when done.
 * - Face detection runs in the browser. The model and WASM files are bundled in this repo and
 *   served from our own origin — never from a CDN.
 * - The CSP in index.html blocks every other origin and must not be loosened.
 *
 * Phase 1 intentionally exports nothing that touches images.
 */
export const PRIVACY_RULES = Object.freeze({
  uploads: false,
  analytics: false,
  persistPhoto: false,
  thirdPartyOrigins: false,
});
