/**
 * Owner decision 4: music keeps playing with the screen locked or the tab hidden, and nothing playback-critical
 * depends on rAF / transitionend / IntersectionObserver / visibility (criteria 26, 34, 36).
 * A real lock screen cannot be driven from Playwright: document.visibilityState is forced to 'hidden' and
 * visibilitychange is dispatched (helpers.instrument). Real-device lock-screen checking stays MANUAL.
 */
import { expect, test } from '@playwright/test';
import { audioState, open, seekAudioTo, setHidden, startPlaying, waitPlaying } from './helpers';

test('hidden tab: the track still auto-advances at its end and keeps playing', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  const first = await startPlaying(app);
  await setHidden(page, true);
  expect(await page.evaluate(() => document.visibilityState)).toBe('hidden');
  await seekAudioTo(page, 39.3);
  await expect.poll(async () => { const s = await audioState(page); return s.src !== first && !s.paused; }, { timeout: 15_000 }).toBe(true);
  // ...and the next one after that, still hidden.
  const second = (await audioState(page)).src;
  await seekAudioTo(page, 39.3);
  await expect.poll(async () => (await audioState(page)).src, { timeout: 15_000 }).not.toBe(second);
  await setHidden(page, false);
});

test('hidden tab: a picked track is consumed at the natural end (pick 1 plays next)', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  const first = await startPlaying(app);
  await app.rows.nth(3).click();
  const picked = (await app.rows.nth(3).getAttribute('aria-label')) ?? '';
  await setHidden(page, true);
  await seekAudioTo(page, 39.3);
  await expect.poll(async () => (await audioState(page)).src, { timeout: 15_000 }).not.toBe(first);
  await setHidden(page, false);
  const title = picked.replace(/^[^:]*:\s*/, '').split(',')[0].trim();
  await expect(app.title).toContainText(title.slice(0, 12));
});

test('hidden tab: the disc animation is paused, audio is not (criterion 34)', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  await startPlaying(app);
  const state = () => page.locator('.disc-spin').first().evaluate((el) => getComputedStyle(el).animationPlayState);
  await expect.poll(state).toBe('running');
  await setHidden(page, true);
  await expect.poll(state).toBe('paused');
  expect((await audioState(page)).paused).toBe(false);
});

test('Media Session handlers are registered and drive the same next/prev as the buttons', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  const first = await startPlaying(app);
  const names = await page.evaluate(() => Object.keys((window as unknown as { __ms: object }).__ms));
  for (const a of ['play', 'pause', 'nexttrack', 'previoustrack']) expect(names).toContain(a);
  await setHidden(page, true);
  await page.evaluate(() => (window as unknown as { __ms: Record<string, () => void> }).__ms.nexttrack());
  await expect.poll(async () => (await audioState(page)).src).not.toBe(first);
  await page.evaluate(() => (window as unknown as { __ms: Record<string, () => void> }).__ms.pause());
  await expect.poll(async () => (await audioState(page)).paused).toBe(true);
  await page.evaluate(() => (window as unknown as { __ms: Record<string, () => void> }).__ms.play());
  await waitPlaying(page);
});

test('dislike-skip works while hidden (lock-screen next consumes the dislike filter)', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  const first = await startPlaying(app);
  await setHidden(page, true);
  await app.dislike.click();
  await expect.poll(async () => (await audioState(page)).src).not.toBe(first);
});

test.describe('phone: no AudioContext, plain <audio> (criterion 36)', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  test('no AudioContext is created while playing and across a hidden-tab advance', async ({ page }) => {
    const app = await open(page, { lang: 'fa' });
    await startPlaying(app);
    await setHidden(page, true);
    await seekAudioTo(page, 39.3);
    await expect.poll(async () => (await audioState(page)).count, { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
    expect(await page.evaluate(() => (window as unknown as { __ctx: number }).__ctx)).toBe(0);
  });
});

test.describe('motion tiers (owner decision 3)', () => {
  test('reduced motion = static: the disc never rotates but playing is still readable', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const app = await open(page, { lang: 'en' });
    await startPlaying(app);
    const anim = await page.locator('.disc-spin').first().evaluate((el) => getComputedStyle(el).animationName);
    expect(anim).toBe('none');
    await expect(app.play).toHaveAccessibleName(app.t.player.pause);
  });
  test('Save-Data = lite: the disc still spins, and no glass / analyser on the page', async ({ page }) => {
    const app = await open(page, { lang: 'en', instrument: { saveData: true } });
    await startPlaying(app);
    const spin = page.locator('.disc-spin').first();
    await expect.poll(() => spin.evaluate((el) => getComputedStyle(el).animationName)).not.toBe('none');
    await expect.poll(() => spin.evaluate((el) => getComputedStyle(el).animationPlayState)).toBe('running');
    // GUESS: the tier is exposed as a class on <html> (motion-lite) per tier.ts / styles.css `html.motion-full`.
    expect(await page.evaluate(() => document.documentElement.className)).not.toContain('motion-full');
    expect(await page.evaluate(() => (window as unknown as { __ctx: number }).__ctx)).toBe(0);
  });
  test('paused and idle on lite: no requestAnimationFrame callbacks for 3 s (criterion 32)', async ({ page }) => {
    await open(page, { lang: 'en', instrument: { saveData: true } });
    await page.waitForTimeout(500); // let startup settle
    const a = await page.evaluate(() => (window as unknown as { __raf: number }).__raf);
    await page.waitForTimeout(3000);
    const b = await page.evaluate(() => (window as unknown as { __raf: number }).__raf);
    expect(b - a).toBe(0);
  });
});
