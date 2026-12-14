/** The light wall (spec v0.140 section 8, B1 to B4). Selectors from backdrop.tsx: .backdrop .bg-set .bg-pool-*. */
import { expect, test, type Page } from '@playwright/test';
import { open, startPlaying } from './helpers';

const pools = (page: Page) =>
  page.evaluate(() =>
    ['tl', 'tr', 'bl', 'br'].map((c) => {
      const sets = document.querySelectorAll('.backdrop .bg-set');
      const el = sets[sets.length - 1].querySelector(`.bg-pool-${c}`) as HTMLElement;
      const cs = getComputedStyle(el);
      return { opacity: Number(cs.opacity), transform: cs.transform, scale: cs.scale };
    }),
  );
const running = (page: Page) =>
  page.evaluate(() =>
    (document.querySelector('.backdrop') as HTMLElement)
      .getAnimations({ subtree: true })
      .filter((a) => a.playState === 'running')
      .map((a) => (a as CSSAnimation).animationName ?? 'transition'),
  );

test.describe('the light wall (v0.140)', () => {
  test('pools follow the bands through opacity only, capped (B1)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await open(page, { lang: 'en' });
    expect(await page.evaluate(() => document.documentElement.classList.contains('motion-full'))).toBe(true);
    const force = (v: string) =>
      page.evaluate((x) => {
        const root = document.documentElement;
        root.classList.add('is-live');
        for (const k of ['--bg-lo', '--bg-mid', '--bg-hi']) root.style.setProperty(k, x);
      }, v);
    await force('1');
    await expect.poll(async () => (await pools(page))[2].opacity, { timeout: 3000 }).toBeCloseTo(0.8, 2);
    const high = await pools(page);
    expect(high[3].opacity).toBeCloseTo(0.8, 2);
    expect(Math.max(...high.map((p) => p.opacity))).toBeLessThanOrEqual(0.8001);
    await force('0');
    await expect.poll(async () => (await pools(page))[2].opacity, { timeout: 3000 }).toBeCloseTo(0.35, 2);
    const low = await pools(page);
    expect(low.map((p) => [p.transform, p.scale])).toEqual(high.map((p) => [p.transform, p.scale]));
  });

  test('Calm is a stored, local choice (B2)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const app = await open(page, { lang: 'en' });
    await app.hero.getByRole('button', { name: app.t.player.playbackSettings }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText(app.t.player.bgCalm, { exact: true }).click();
    await expect(page.locator('html.bg-calm')).toHaveCount(1);
    expect(await page.evaluate(() => localStorage.getItem('afrows.bgCalm'))).toBe('1');
    await page.reload();
    await expect(app.play).toBeVisible();
    await expect(page.locator('html.bg-calm')).toHaveCount(1);
    await page.waitForTimeout(1000); // past any cross-fade
    for (const p of await pools(page)) expect(p.opacity).toBeCloseTo(0.55, 2);
    expect(await running(page)).toEqual([]);
    // Back to Animated: the class and the key go.
    await app.hero.getByRole('button', { name: app.t.player.playbackSettings }).click();
    await page.getByRole('dialog').getByText(app.t.player.bgAnimated, { exact: true }).click();
    await expect(page.locator('html.bg-calm')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('afrows.bgCalm'))).toBeNull();
  });

  test('static: a still picture (B3)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    const app = await open(page, { lang: 'en' });
    await startPlaying(app);
    await page.waitForTimeout(500);
    expect(await running(page)).toEqual([]);
    await app.hero.getByRole('button', { name: app.t.player.playbackSettings }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText(app.t.player.sleepTimer, { exact: true })).toBeVisible();
    await expect(dialog.getByText(app.t.player.background, { exact: true })).toHaveCount(0);
  });

  test('phones: no analyser, no reactive values (B4)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(() => {
      const w = window as unknown as { __ctx: number; AudioContext: typeof AudioContext };
      w.__ctx = 0;
      const Orig = w.AudioContext;
      if (Orig) {
        w.AudioContext = class extends Orig {
          constructor(...args: ConstructorParameters<typeof AudioContext>) {
            super(...args);
            (window as unknown as { __ctx: number }).__ctx++;
          }
        };
      }
    });
    const app = await open(page, { lang: 'fa' });
    await startPlaying(app);
    await page.waitForTimeout(2000);
    expect(await page.evaluate(() => (window as unknown as { __ctx: number }).__ctx)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--bg-lo'))).toBe('');
    await expect(page.locator('.backdrop .bg-pool')).toHaveCount(4);
  });
});
