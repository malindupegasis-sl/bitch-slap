import { test, expect } from '@playwright/test';

/**
 * Rough "as if on an iPhone" check: Chromium with 4x CPU throttling. Logs frame rate during a slap.
 * Not a substitute for a real device — but it caught the last game's draw-call problem.
 */
test('frame rate under 4x CPU throttle (Chromium only)', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CPU throttling needs CDP');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('./');
  await page.waitForFunction(() => window.__BS__?.ready === true);
  await page.locator('#btn-skip').tap();
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => window.__BS__!.drawCalls().frames);
  const t0 = Date.now();
  await page.locator('[data-slap="wet-lettuce"]').tap();
  await page.waitForFunction(() => window.__BS__!.state() === 'idle' && window.__BS__!.impacts() >= 1, null, { timeout: 15_000 });
  const frames = (await page.evaluate(() => window.__BS__!.drawCalls().frames)) - before;
  const fps = (frames * 1000) / (Date.now() - t0);
  console.log(`throttled fps ≈ ${fps.toFixed(1)} (${frames} frames); draws max ${(await page.evaluate(() => window.__BS__!.drawCalls())).max}`);
  // headless Chromium uses software GL here, so only sanity-check that it keeps animating
  expect(fps).toBeGreaterThan(2);
});
