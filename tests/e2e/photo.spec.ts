import { test, expect, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';

const FIX = 'tests/fixtures';
const PORTRAIT = `${FIX}/front-light-collins-nasa.png`;
const NOFACE = `${FIX}/noface-shapes.png`;
const GROUP = readdirSync(FIX).find((f) => f.startsWith('group-'));

function watch(page: Page) {
  const errors: string[] = [];
  const own = new URL(String(test.info().project.use.baseURL)).host;
  const foreign: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol !== 'data:' && u.protocol !== 'blob:' && u.host !== own) foreign.push(r.url());
  });
  return { errors, foreign };
}

async function open(page: Page) {
  await page.goto('./');
  await page.waitForFunction(() => window.__BS__?.ready === true, null, { timeout: 15_000 });
  await expect(page.locator('#screen-start')).toBeVisible();
  await expect(page.getByText('Who are we slapping today?')).toBeVisible();
}

/** Tap Upload (starts the model download), optionally wait for warm-up, then pick `file`. */
async function upload(page: Page, file: string, { waitWarm = true } = {}) {
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('#btn-upload').tap()]);
  if (waitWarm) await page.waitForFunction(() => window.__BS__!.detectorReady(), null, { timeout: 45_000 });
  const after: string[] = [];
  page.on('request', (r) => after.push(r.url()));
  await chooser.setFiles(file);
  return after;
}

const storageIsEmpty = (page: Page) => page.evaluate(async () => {
  const idb = 'databases' in indexedDB ? await indexedDB.databases() : [];
  const cacheKeys = 'caches' in self ? await caches.keys() : [];
  return localStorage.length === 0 && sessionStorage.length === 0 && idb.length === 0 && cacheKeys.length === 0;
});

test('photo → face on Kevin → Wet Lettuce, with no request after the photo is chosen', async ({ page }) => {
  const w = watch(page);
  await open(page);
  const after = await upload(page, PORTRAIT);
  await page.waitForFunction(() => window.__BS__!.screen() === 'play', null, { timeout: 20_000 });
  const face = await page.evaluate(() => window.__BS__!.face());
  expect(face).toMatchObject({ mode: 'photo', source: 'detect', faces: 1 });
  console.log(`face on screen ${face.ms}ms after choosing the photo`);
  expect(face.ms).toBeLessThan(5000);

  await page.locator('[data-slap="wet-lettuce"]').tap();
  await page.waitForFunction(() => window.__BS__!.impacts() >= 1, null, { timeout: 10_000 });
  await page.waitForFunction(() => window.__BS__!.state() === 'idle', null, { timeout: 15_000 });
  expect(await page.evaluate(() => window.__BS__!.history())).toEqual(['windup', 'contact', 'hitstop', 'reaction', 'recovery', 'idle']);
  const d = await page.evaluate(() => window.__BS__!.drawCalls());
  expect(d.max).toBeLessThan(15);

  expect(after, 'no network request after the photo is chosen').toEqual([]);
  expect(await storageIsEmpty(page), 'nothing written to storage').toBe(true);
  expect(w.errors).toEqual([]);
  expect(w.foreign).toEqual([]);
});

test('picking the photo before warm-up finishes shows the loader, then the face', async ({ page }) => {
  const w = watch(page);
  await open(page);
  await upload(page, PORTRAIT, { waitWarm: false });
  await page.waitForFunction(() => window.__BS__!.screen() === 'play', null, { timeout: 45_000 });
  expect(await page.evaluate(() => window.__BS__!.face().mode)).toBe('photo');
  expect(w.errors).toEqual([]);
});

test('no face found → manual crop → slap', async ({ page }) => {
  const w = watch(page);
  await open(page);
  const after = await upload(page, NOFACE);
  await page.waitForFunction(() => window.__BS__!.screen() === 'crop', null, { timeout: 20_000 });
  await expect(page.locator('#crop-msg')).toContainText("Couldn't find a face");
  // drag the circle with a real pointer gesture
  const before = await page.evaluate(() => window.__BS__!.cropCircle());
  const box = (await page.locator('#crop-canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 + 10, { steps: 5 });
  await page.mouse.up();
  const moved = await page.evaluate(() => window.__BS__!.cropCircle());
  expect(moved.cx).toBeGreaterThan(before.cx);
  await page.locator('#btn-crop-use').tap();
  await page.waitForFunction(() => window.__BS__!.screen() === 'play');
  expect(await page.evaluate(() => window.__BS__!.face())).toMatchObject({ mode: 'photo', source: 'crop' });
  await page.locator('[data-slap="wet-lettuce"]').tap();
  await page.waitForFunction(() => window.__BS__!.impacts() >= 1, null, { timeout: 10_000 });
  expect(after).toEqual([]);
  expect(w.errors).toEqual([]);
});

test('group photo: largest face first, tap to switch', async ({ page }) => {
  test.skip(!GROUP, 'no group fixture');
  await open(page);
  await upload(page, `${FIX}/${GROUP}`);
  await page.waitForFunction(() => window.__BS__!.screen() === 'play', null, { timeout: 20_000 });
  const face = await page.evaluate(() => window.__BS__!.face());
  expect(face.faces).toBeGreaterThanOrEqual(2);
  const thumbs = page.locator('.face-thumb');
  await expect(thumbs).toHaveCount(face.faces);
  await expect(thumbs.first()).toHaveClass(/on/); // largest is first and selected
  await thumbs.nth(1).tap();
  await expect(thumbs.nth(1)).toHaveClass(/on/);
  const switched = await page.evaluate(() => window.__BS__!.face().selected);
  expect(switched).not.toBe(face.selected);
});

test('New face goes back to the start and drops the photo; Skip slaps Kevin', async ({ page }) => {
  await open(page);
  await upload(page, PORTRAIT);
  await page.waitForFunction(() => window.__BS__!.screen() === 'play', null, { timeout: 20_000 });
  await page.locator('#btn-newface').tap();
  await expect(page.locator('#screen-start')).toBeVisible();
  expect(await page.evaluate(() => window.__BS__!.face())).toMatchObject({ mode: 'kevin', faces: 0, photoSize: null });
  await page.locator('#btn-skip').tap();
  await page.waitForFunction(() => window.__BS__!.screen() === 'play');
  await page.keyboard.press('1');
  await page.waitForFunction(() => window.__BS__!.impacts() >= 1, null, { timeout: 10_000 });
  expect(await page.evaluate(() => window.__BS__!.face().mode)).toBe('kevin');
});

test('slap buttons and keys do nothing on the start screen', async ({ page }) => {
  await open(page);
  await page.keyboard.press('1');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__BS__!.state())).toBe('idle');
});
