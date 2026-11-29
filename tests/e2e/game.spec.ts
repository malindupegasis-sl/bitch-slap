import { test, expect, type Page } from '@playwright/test';

/** Collect console errors, page errors and any request to another origin. */
function watch(page: Page) {
  const own = new URL(String(test.info().project.use.baseURL)).host;
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return;
    if (u.host !== own) foreign.push(r.url());
  });
  return { errors, foreign };
}

async function load(page: Page) {
  await page.goto('./');
  await page.waitForFunction(() => window.__BS__?.ready === true, null, { timeout: 15_000 });
  await expect(page.locator('#stage canvas')).toBeVisible();
  // Phase 2: the start screen comes first; these tests slap Kevin
  await expect(page.locator('#screen-start')).toBeVisible();
  await page.locator('#btn-skip').tap();
  await page.waitForFunction(() => window.__BS__!.screen() === 'play');
}

const SEQUENCE = ['windup', 'contact', 'hitstop', 'reaction', 'recovery', 'idle'];

test('loads with no console errors and no other-origin requests', async ({ page }) => {
  const w = watch(page);
  await load(page);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__BS__!.state())).toBe('idle');
  expect(await page.evaluate(() => window.__BS__!.running())).toBe(true);
  expect(w.errors).toEqual([]);
  expect(w.foreign).toEqual([]);
});

test('all four buttons are visible and inside the viewport; only Wet Lettuce is active', async ({ page }) => {
  await load(page);
  const vp = page.viewportSize()!;
  const buttons = page.locator('.slap-btn');
  await expect(buttons).toHaveCount(4);
  for (let i = 0; i < 4; i++) {
    const box = (await buttons.nth(i).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 0.5);
    expect(box.height).toBeGreaterThanOrEqual(60); // thumb-sized
  }
  await expect(page.locator('.slap-btn.soon')).toHaveCount(3);
  await expect(page.locator('[data-slap="wet-lettuce"]')).not.toHaveClass(/soon/);
  if (vp.width > vp.height) {
    // landscape: two bottom-left, two bottom-right
    const xs = await Promise.all([0, 1, 2, 3].map(async (i) => (await buttons.nth(i).boundingBox())!.x));
    expect(xs[1]).toBeLessThan(vp.width / 2);
    expect(xs[2]).toBeGreaterThan(vp.width / 2);
  }
});

test('tapping Wet Lettuce runs the full slap', async ({ page }) => {
  const w = watch(page);
  await load(page);
  await page.locator('[data-slap="wet-lettuce"]').tap();
  await page.waitForFunction(() => window.__BS__!.impacts() >= 1, null, { timeout: 5000 });
  await page.waitForFunction(() => window.__BS__!.expression() === 'disappointed', null, { timeout: 2000 });
  await page.waitForFunction(() => window.__BS__!.state() === 'idle', null, { timeout: 8000 });
  expect(await page.evaluate(() => window.__BS__!.history())).toEqual(SEQUENCE);
  expect(await page.evaluate(() => window.__BS__!.impacts())).toBe(1);
  expect(w.errors).toEqual([]);
  expect(w.foreign).toEqual([]);
});

test('a tap during a slap is queued, not dropped', async ({ page }) => {
  await load(page);
  const btn = page.locator('[data-slap="wet-lettuce"]');
  await btn.tap();
  await page.waitForFunction(() => window.__BS__!.state() === 'windup');
  await btn.tap();
  await btn.tap(); // latest wins: still exactly one queued
  await page.waitForFunction(() => window.__BS__!.impacts() >= 2, null, { timeout: 10_000 });
  await page.waitForFunction(() => window.__BS__!.state() === 'idle', null, { timeout: 10_000 });
  expect(await page.evaluate(() => window.__BS__!.impacts())).toBe(2);
});

test('coming-soon buttons do nothing', async ({ page }) => {
  await load(page);
  await page.locator('[data-slap="karate-chop"]').tap({ force: true }); // aria-disabled, but a thumb can still hit it
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__BS__!.state())).toBe('idle');
});

test('keys 1 and A trigger Wet Lettuce', async ({ page }) => {
  await load(page);
  await page.keyboard.press('1');
  await page.waitForFunction(() => window.__BS__!.impacts() >= 1, null, { timeout: 5000 });
  await page.waitForFunction(() => window.__BS__!.state() === 'idle', null, { timeout: 8000 });
  await page.keyboard.press('a');
  await page.waitForFunction(() => window.__BS__!.impacts() >= 2, null, { timeout: 5000 });
  await page.keyboard.press('2'); // coming soon
  await page.waitForTimeout(200);
});

test('draw calls stay under budget (< 15 per frame) through a slap', async ({ page }) => {
  await load(page);
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__BS__!.resetDrawCalls());
  await page.locator('[data-slap="wet-lettuce"]').tap();
  await page.waitForFunction(() => window.__BS__!.state() === 'idle' && window.__BS__!.impacts() >= 1, null, { timeout: 8000 });
  const d = await page.evaluate(() => window.__BS__!.drawCalls());
  console.log(`draw calls: max ${d.max}, frames ${d.frames}`);
  expect(d.frames).toBeGreaterThan(10);
  expect(d.max).toBeGreaterThan(0);
  expect(d.max).toBeLessThan(15);
});

test('pauses when hidden and resumes when visible', async ({ page }) => {
  await load(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await page.evaluate(() => window.__BS__!.running())).toBe(false);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(await page.evaluate(() => window.__BS__!.running())).toBe(true);
});

test('survives rotation / resize', async ({ page }) => {
  const w = watch(page);
  await load(page);
  const vp = page.viewportSize()!;
  await page.setViewportSize({ width: vp.height, height: vp.width });
  await page.waitForTimeout(400);
  const canvas = (await page.locator('#stage canvas').boundingBox())!;
  expect(Math.round(canvas.width)).toBe(vp.height);
  expect(Math.round(canvas.height)).toBe(vp.width);
  await page.locator('[data-slap="wet-lettuce"]').tap();
  await page.waitForFunction(() => window.__BS__!.impacts() >= 1, null, { timeout: 5000 });
  expect(w.errors).toEqual([]);
});
