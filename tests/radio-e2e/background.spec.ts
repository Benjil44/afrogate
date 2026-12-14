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

test('hidden tab: auto-advance with warm next keeps the music going (P7)', async ({ page }) => {
  // WARM_SWAP_ON_AUTO is false in v0.140 (pending a real locked-phone check): an automatic advance never
  // swaps in the warmed element by itself. With the default 3 s crossfade (desktop) the fade reuses the
  // warmed element without reloading it; with crossfade off the advance takes today's cold path on the
  // element that was playing. Either way the next track plays while the tab is hidden.
  const app = await open(page, { lang: 'en' });
  await startPlaying(app);
  const els = () => page.evaluate(() => {
    const w = window as unknown as { __allAudios: HTMLMediaElement[] };
    return w.__allAudios.map((a) => ({ src: a.getAttribute('src') ?? '', paused: a.paused }));
  });
  await expect.poll(async () => (await audioState(page)).standbySrc, { timeout: 5000 }).not.toBe('');
  const before = await els();
  const standbyIndex = before.findIndex((e) => e.paused && e.src);
  const warm = before[standbyIndex].src;
  await setHidden(page, true);
  await seekAudioTo(page, 39.3);
  await expect.poll(async () => { const s = await audioState(page); return s.src.endsWith(warm.split('/').pop() ?? '') && !s.paused; }, { timeout: 15_000 }).toBe(true);
  const after = await els();
  expect(after[standbyIndex].paused).toBe(false); // the crossfade played the warmed element itself
  await waitPlaying(page);
  await setHidden(page, false);
});

test('hidden tab, crossfade off: auto-advance takes the cold path and keeps playing (P7, WARM_SWAP_ON_AUTO = false)', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('afrows.crossfade', '0'));
  const app = await open(page, { lang: 'en' });
  const first = await startPlaying(app);
  await expect.poll(async () => (await audioState(page)).standbySrc, { timeout: 5000 }).not.toBe('');
  const activeIndex = await page.evaluate(() => (window as unknown as { __allAudios: HTMLMediaElement[] }).__allAudios.findIndex((a) => !a.paused));
  await setHidden(page, true);
  await seekAudioTo(page, 39.3);
  await expect.poll(async () => { const s = await audioState(page); return s.src !== first && !s.paused; }, { timeout: 15_000 }).toBe(true);
  const nowIndex = await page.evaluate(() => (window as unknown as { __allAudios: HTMLMediaElement[] }).__allAudios.findIndex((a) => !a.paused));
  expect(nowIndex).toBe(activeIndex); // no swap on an automatic advance
  await waitPlaying(page);
  await setHidden(page, false);
});
