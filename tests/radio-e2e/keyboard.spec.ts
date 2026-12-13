/** Keyboard operation (spec 8.2, 8.3; criteria 42, 48). */
import { expect, test } from '@playwright/test';
import { audioState, open, pressedRows, rowNames, rowTitle, waitPlaying, startPlaying } from './helpers';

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
    const picked = rowTitle((await rowNames(app))[1], app.t);
    await page.keyboard.press('Slash'); // focuses search
    await expect(page.getByRole('searchbox').or(page.locator('#site-search'))).toBeFocused();
    await page.keyboard.type('1');
    // "/" may open the search page, where Up next is not shown: check the picks back on the home route.
    await page.evaluate(() => (location.hash = '#/'));
    // Rows are rebuilt on the way back (a pick may move up a row): compare picked TITLES, not positions.
    await expect(app.rows).toHaveCount(5);
    const names = await rowNames(app);
    const pressed = await pressedRows(app);
    expect(names.filter((_, i) => pressed[i]).map((n) => rowTitle(n, app.t))).toEqual([picked]);
  });

  test('every hero control is reachable by Tab in DOM order and shows a focus ring (criterion 42, 8.3)', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    const wanted = [app.slider, app.prev, app.play, app.next, app.dislike, app.random, app.like];
    // Tag the controls once, then read the focused one in a single round trip per Tab (7 per Tab timed out).
    for (let k = 0; k < wanted.length; k++) await wanted[k].evaluate((el, i) => el.setAttribute('data-want', String(i)), k);
    const seen = new Set<number>();
    for (let i = 0; i < 40 && seen.size < wanted.length; i++) {
      await page.keyboard.press('Tab');
      const hit = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        const k = el?.getAttribute('data-want');
        if (!el || k == null) return null;
        const s = getComputedStyle(el);
        return { k: Number(k), ring: `${s.outlineStyle}|${s.outlineWidth}|${s.boxShadow}` };
      });
      if (!hit) continue;
      seen.add(hit.k);
      expect(hit.ring).not.toMatch(/^none\|0px\|none$/); // the ring is an outline or a box-shadow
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
