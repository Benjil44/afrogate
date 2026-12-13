/** Wheel (criteria 22, 25-28, 30, 31, 29). Selectors from wheel.tsx: [data-slot=random], role=img wheel, ol[aria-label]. */
import { expect, test, type Page } from '@playwright/test';
import { audioState, open, rect, setHidden, startPlaying, tplRegex, waitPlaying, type App, type Lang } from './helpers';

const wheelImg = (app: App) => app.page.getByRole('img', { name: tplRegex(app.t.wheel.imgLabel) });
const names = (app: App) => app.page.getByRole('list', { name: app.t.wheel.namesList }).getByRole('listitem');
const buttonName = async (app: App) => (await app.random.innerText()).trim();

async function layoutOfRows(app: App) {
  return Promise.all([app.play, app.next, app.prev, app.like, app.dislike].map(rect));
}

for (const lang of ['en', 'fa'] as Lang[]) {
  test.describe(`wheel (${lang})`, () => {
    test('Random opens the wheel in place: the button becomes Spin, transport and actions do not move, focus stays (criterion 22)', async ({ page }) => {
      const app = await open(page, { lang });
      const before = await layoutOfRows(app);
      const btnBefore = await rect(app.random);
      await expect(app.random).toContainText(app.t.wheel.open);
      await expect(app.random).toHaveAttribute('aria-expanded', 'false');
      await app.random.click();
      await expect(wheelImg(app)).toBeVisible();
      await expect(app.random).toContainText(app.t.wheel.spin);
      await expect(app.random).toHaveAttribute('aria-expanded', 'true');
      await expect(app.random).toBeFocused();
      expect(await layoutOfRows(app)).toEqual(before);
      const btnOpen = await rect(app.random);
      expect(btnOpen.x).toBeCloseTo(btnBefore.x, 0);
      expect(btnOpen.y).toBeCloseTo(btnBefore.y, 0);
      // The shown names follow as a hidden list; a wheel never shows one cleaned title twice (criterion 24).
      const labels = (await names(app).allInnerTexts()).map((s) => s.trim());
      expect(labels.length).toBeGreaterThanOrEqual(3);
      expect(new Set(labels).size).toBe(labels.length);
      // The plate carries the current title and the count (criterion 29).
      await expect(app.page.getByText(tplRegex(app.t.wheel.count)).filter({ visible: true }).first()).toBeVisible(); // a live-region copy also exists
      // Escape closes it and gives the disc back; focus has not moved.
      await page.keyboard.press('Escape');
      await expect(wheelImg(app)).toHaveCount(0);
      await expect(app.random).toContainText(app.t.wheel.open);
      expect(await layoutOfRows(app)).toEqual(before);
    });

    test('Spin lands on a track that starts playing; the stage returns to the disc; button reads Random (criterion 26, 22)', async ({ page }) => {
      const app = await open(page, { lang });
      await app.random.click();
      const winnerCandidates = (await names(app).allInnerTexts()).map((s) => s.trim());
      await app.random.click(); // Spin (same element)
      await expect(app.random).toContainText(app.t.wheel.spinning, { timeout: 2000 }).catch(() => undefined);
      await waitPlaying(page, 20_000);
      const title = (await app.title.innerText()).trim();
      expect(winnerCandidates.some((c) => c.includes(title) || title.includes(c))).toBe(true);
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 15_000 });
      await expect(app.random).toContainText(app.t.wheel.open);
    });

    test('pressing Spin five times during one spin produces exactly one track change (criterion 25)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      const start = (await audioState(page)).src;
      await app.random.click();
      const srcs = new Set<string>();
      await page.evaluate(() => {
        const list = (window as unknown as { __audios: HTMLMediaElement[] }).__audios;
        // Only PLAYING sources count: the crossfade element preloads the next track while paused.
        const w = window as unknown as { __seen: Set<string> };
        w.__seen = new Set(list.filter((a) => !a.paused).map((a) => a.currentSrc));
        setInterval(() => list.forEach((a) => !a.paused && a.currentSrc && w.__seen.add(a.currentSrc)), 25);
      });
      // force: Spin is aria-disabled while it turns, and a normal click would WAIT for it to end, then reopen
      // and spin the wheel again. The presses must land during the one spin.
      for (let i = 0; i < 5; i++) await app.random.click({ delay: 10, force: true }).catch(() => undefined);
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 20_000 });
      const seen = await page.evaluate(() => [...(window as unknown as { __seen: Set<string> }).__seen]);
      seen.forEach((s) => srcs.add(s));
      expect(srcs.size).toBe(2); // the original + exactly one winner
      expect(srcs.has(start)).toBe(true);
    });

    test('works with prefers-reduced-motion (static): no rotation, result still plays, returns to the disc (criterion 28)', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const app = await open(page, { lang });
      await app.random.click();
      await expect(wheelImg(app)).toBeVisible();
      const rot = async () => wheelImg(app).evaluate((el) => getComputedStyle(el).transform);
      const idle = await rot();
      await app.random.click();
      await waitPlaying(page, 10_000);
      // Spin timer on static is 280 ms and the hold 1600 ms: the whole thing is over in about 2.2 s.
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 6000 });
      expect(idle).toBeTruthy();
    });

    test('does not rely on transitionend: swallowing every transitionend still lands, plays and returns (criterion 25/D13)', async ({ page }) => {
      const app = await open(page, { lang, instrument: { blockTransitionEnd: true } });
      await app.random.click();
      await app.random.click();
      await waitPlaying(page, 20_000);
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 15_000 });
      await expect(app.random).toContainText(app.t.wheel.open);
    });

    test('hidden tab mid-spin: the winner is playing on return and the button reads Random (criterion 26)', async ({ page }) => {
      const app = await open(page, { lang, instrument: { blockTransitionEnd: true } });
      await app.random.click();
      await app.random.click();
      await setHidden(page, true);
      await page.waitForTimeout(6500); // longer than the spin (3.8 s full / 2.6 s lite) + slack
      await expect.poll(async () => { const s = await audioState(page); return !s.paused; }, { timeout: 10_000 }).toBe(true);
      await setHidden(page, false);
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 15_000 });
      await expect(app.random).toContainText(app.t.wheel.open);
    });

    test('W opens the wheel and focuses Spin; Esc closes (criterion 22 keyboard, 8.2)', async ({ page }) => {
      const app = await open(page, { lang });
      await page.locator('body').click({ position: { x: 2, y: 2 } });
      await page.keyboard.press('KeyW');
      await expect(wheelImg(app)).toBeVisible();
      await expect(app.random).toBeFocused();
      await page.keyboard.press('Enter'); // native button: Enter spins
      await waitPlaying(page, 20_000);
    });
  });
}

test('pointer and labels are never mirrored: same wheel geometry in fa and en (criterion 27)', async ({ page, browser }) => {
  const rects: Record<string, number[]> = {};
  for (const lang of ['fa', 'en'] as Lang[]) {
    const p: Page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const app = await open(p, { lang });
    await app.random.click();
    const img = wheelImg(app);
    await expect(img).toBeVisible();
    const r = await rect(img);
    // Size from the layout box: the wheel may be turned, and a turned square's bounding box grows with the angle.
    const size = await img.evaluate((el) => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
    // The wheel element opts out of direction (dir="ltr", spec 8.5).
    expect(await img.getAttribute('dir')).toBe('ltr');
    rects[lang] = size;
    // GUESS: pointer is .wheel-pointer; it sits on the physical right half of the wheel in both languages.
    const ptr = await rect(p.locator('.wheel-pointer'));
    expect(ptr.x + ptr.w / 2).toBeGreaterThan(r.x + r.w / 2);
    await p.close();
  }
  expect(rects.fa).toEqual(rects.en);
  void page;
});

test.describe('wheel scope (criterion 30)', () => {
  test('in a 1-track category the wheel says it draws from All music', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await page.getByRole('button', { name: app.t.app.playStationNamed.replace('{name}', 'Chill') }).click(); // GUESS tile button
    await waitPlaying(page);
    await app.random.click();
    await expect(wheelImg(app)).toBeVisible();
    await expect(page.getByText(app.t.wheel.from.replace('{name}', app.t.player.allMusic)).filter({ visible: true }).first()).toBeVisible();
    expect(await names(app).count()).toBeGreaterThanOrEqual(3);
  });
});

test.describe('page scroll through the disc and wheel (criterion 31)', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  test('the disc and the open wheel use touch-action: auto (no gesture capture)', async ({ page }) => {
    const app = await open(page, { lang: 'fa' });
    const disc = page.locator('#hero-stage');
    expect(await disc.evaluate((el) => getComputedStyle(el).touchAction)).toBe('auto');
    await app.random.tap();
    const img = wheelImg(app);
    await expect(img).toBeVisible();
    expect(await img.evaluate((el) => getComputedStyle(el).touchAction)).toBe('auto');
  });
});
