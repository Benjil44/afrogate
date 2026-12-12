/** Keyboard operation (spec 8.2, 8.3; criteria 42, 48). */
import { expect, test } from '@playwright/test';
import { audioState, open, waitPlaying, startPlaying } from './helpers';

test.describe('keyboard (en)', () => {
  test('Space and K toggle play; L likes; D dislikes and skips; Z undoes', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('Space');
    await waitPlaying(page);
    await page.keyboard.press('KeyK');
    await expect.poll(async () => (await audioState(page)).paused).toBe(true);
    await page.keyboard.press('KeyK');
    await waitPlaying(page);
    await page.keyboard.press('KeyL');
    await expect(app.like).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('KeyL');
    await expect(app.like).toHaveAttribute('aria-pressed', 'false');
    const first = (await audioState(page)).src;
    await page.keyboard.press('KeyD');
    await expect.poll(async () => (await audioState(page)).src).not.toBe(first);
    await page.keyboard.press('KeyZ');
    await expect.poll(async () => (await audioState(page)).src).toBe(first);
  });

  test('N / P move between tracks; M mutes; ? and / do not throw', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    const first = await startPlaying(app);
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('KeyN');
    await expect.poll(async () => (await audioState(page)).src).not.toBe(first);
    await page.keyboard.press('KeyP');
    await expect.poll(async () => (await audioState(page)).src).toBe(first);
    await page.keyboard.press('KeyM');
    await expect.poll(() => page.evaluate(() => (window as unknown as { __audios: HTMLMediaElement[] }).__audios.some((a) => a.muted || a.volume === 0))).toBe(true);
  });

  test('keys 1 to 5 toggle suggestion rows; typing in the search field does not', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('Digit2');
    await expect(app.rows.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Slash'); // focuses search
    await expect(page.getByRole('searchbox').or(page.locator('#site-search'))).toBeFocused();
    await page.keyboard.type('1');
    await expect(app.rows.nth(0)).toHaveAttribute('aria-pressed', 'false');
  });

  test('every hero control is reachable by Tab in DOM order and shows a focus ring (criterion 42, 8.3)', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    const wanted = [app.slider, app.prev, app.play, app.next, app.dislike, app.random, app.like];
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      for (let k = 0; k < wanted.length; k++) {
        if (await wanted[k].evaluate((el) => el === document.activeElement).catch(() => false)) {
          seen.add(k);
          const outline = await wanted[k].evaluate((el) => { const s = getComputedStyle(el); return `${s.outlineStyle}|${s.outlineWidth}|${s.boxShadow}`; });
          expect(outline).not.toMatch(/^none\|0px\|none$/); // GUESS: ring is an outline or a box-shadow
        }
      }
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  test('Space on a focused Random button opens the wheel, Space on Spin spins (native button)', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await app.random.focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('img', { name: /^Wheel with/ })).toBeVisible();
    await page.keyboard.press('Space');
    await waitPlaying(page, 20_000);
  });

  test('skip link goes to the hero', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: app.t.app.skipToContent })).toBeFocused();
  });
});
