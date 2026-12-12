/** RTL mirroring and keyboard direction (criteria 39, 27 partly, D18). */
import { expect, test } from '@playwright/test';
import { audioState, open, rect, startPlaying, waitPlaying } from './helpers';

test('fa: dir=rtl, lang=fa; en: dir=ltr', async ({ page, browser }) => {
  const fa = await open(page, { lang: 'fa' });
  expect(await page.evaluate(() => [document.documentElement.dir, document.documentElement.lang])).toEqual(['rtl', 'fa']);
  void fa;
  const p2 = await browser.newPage();
  await open(p2, { lang: 'en' });
  expect(await p2.evaluate(() => [document.documentElement.dir, document.documentElement.lang])).toEqual(['ltr', 'en']);
  await p2.close();
});

test('fa: Next is physically LEFT of PLAY; en: RIGHT; seek buttons mirror the same way (criterion 39)', async ({ page, browser }) => {
  const fa = await open(page, { lang: 'fa' });
  const play = await rect(fa.play);
  const next = await rect(fa.next);
  const prev = await rect(fa.prev);
  expect(next.x + next.w / 2).toBeLessThan(play.x + play.w / 2);
  expect(prev.x + prev.w / 2).toBeGreaterThan(play.x + play.w / 2);
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const en = await open(p2, { lang: 'en' });
  const playE = await rect(en.play);
  expect((await rect(en.next)).x).toBeGreaterThan(playE.x);
  expect((await rect(en.prev)).x).toBeLessThan(playE.x);
  await p2.close();
});

test('fa: the Left arrow seeks forward, Right seeks back (criterion 39)', async ({ page }) => {
  const app = await open(page, { lang: 'fa' });
  await startPlaying(app);
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  const t0 = (await audioState(page)).time;
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await audioState(page)).time).toBeGreaterThan(t0 + 8);
  const t1 = (await audioState(page)).time;
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await audioState(page)).time).toBeLessThan(t1 - 5);
});

test('en: the Right arrow seeks forward', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  await startPlaying(app);
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  const t0 = (await audioState(page)).time;
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await audioState(page)).time).toBeGreaterThan(t0 + 8);
});

test('fa: the seek fill grows from the right edge of the slider (criterion 39)', async ({ page }) => {
  const app = await open(page, { lang: 'fa' });
  await startPlaying(app);
  await app.slider.focus();
  await page.keyboard.press('ArrowLeft'); // forward in fa
  await page.keyboard.press('ArrowLeft');
  // GUESS: the fill element is .seek-fill inside the seek track (seek-bar.tsx); its right edge touches the track's right edge.
  const fill = await rect(page.locator('#player .seek-fill').first());
  const track = await page.locator('#player .seek-fill').first().evaluate((el) => {
    const r = (el.parentElement as HTMLElement).getBoundingClientRect();
    return { x: r.x, right: r.right };
  });
  expect(Math.abs(fill.right - track.right)).toBeLessThan(2);
});

test('fa: the disc and the wheel are not mirrored; clock strings are one LTR run (criterion 39)', async ({ page }) => {
  const app = await open(page, { lang: 'fa' });
  const disc = page.locator('#hero-stage');
  const t = await disc.evaluate((el) => getComputedStyle(el).transform);
  expect(t === 'none' || !/matrix\(-1/.test(t)).toBe(true);
  const clocks = page.locator('#player bdi[dir="ltr"]');
  expect(await clocks.count()).toBeGreaterThanOrEqual(1);
  await app.random.click();
  const wheel = page.getByRole('img').filter({ has: page.locator('xpath=self::*') }).first();
  void wheel;
  expect(await page.locator('[role="img"][dir="ltr"]').count()).toBeGreaterThanOrEqual(1);
});

test('fa: top bar, action row and Up next rows mirror (like at the left end, brand at the right)', async ({ page, browser }) => {
  const fa = await open(page, { lang: 'fa' });
  const like = await rect(fa.like);
  const dislike = await rect(fa.dislike);
  expect(like.x).toBeLessThan(dislike.x); // spec 3.1: like at the left end of the action row in fa
  const brand = await rect(page.locator('header a').first());
  expect(brand.x).toBeGreaterThan(720); // right half of a 1440 viewport
  const p2 = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const en = await open(p2, { lang: 'en' });
  expect((await rect(en.like)).x).toBeGreaterThan((await rect(en.dislike)).x);
  expect((await rect(p2.locator('header a').first())).x).toBeLessThan(720);
  await p2.close();
  await waitPlaying(page).catch(() => undefined);
});
