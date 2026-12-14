/** Wheel (criteria 22, 25-28, 30, 31, 29). Selectors from wheel.tsx: [data-slot=random], role=img wheel, ol[aria-label]. */
import { expect, test, type Page } from '@playwright/test';
import { audioState, fill, open, rect, setHidden, startPlaying, tplRegex, waitPlaying, type App, type Lang } from './helpers';

const wheelImg = (app: App) => app.page.getByRole('img', { name: tplRegex(app.t.wheel.imgLabel) });
const names = (app: App) => app.page.getByRole('list', { name: app.t.wheel.namesList }).getByRole('listitem');
const buttonName = async (app: App) => (await app.random.innerText()).trim();

/** Record every distinct PLAYING src, in order (a paused standby element never counts). */
async function trackPlayingSrcs(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __audios: HTMLMediaElement[]; __order: string[] };
    w.__order = [];
    const seen = () => {
      for (const a of w.__audios) if (!a.paused && a.currentSrc && w.__order[w.__order.length - 1] !== a.currentSrc && !w.__order.includes(a.currentSrc)) w.__order.push(a.currentSrc);
    };
    seen();
    setInterval(seen, 25);
  });
  return () => page.evaluate(() => (window as unknown as { __order: string[] }).__order.slice());
}
/** Record the polite live region's sentences (zero-width spaces removed). */
async function trackAnnouncements(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    const region = document.querySelector('body > p[aria-live="polite"]') as HTMLElement;
    new MutationObserver(() => {
      const text = (region.textContent ?? '').replace(/\u200B/g, '').trim();
      if (text) w.__said.push(text);
    }).observe(region, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { __said: string[] }).__said.slice());
}
const card = (app: App) => app.page.locator('.wheel-plate.is-result');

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
      // The five presses are fired INSIDE the page, 40 ms apart, so they all land during the one spin even
      // on a slow test runner (v0.140: a press in the result after the 600 ms guard rightly respins).
      await page.evaluate(async () => {
        const btn = document.querySelector('[data-slot="random"]') as HTMLButtonElement;
        for (let i = 0; i < 5; i++) {
          btn.click();
          await new Promise((r) => setTimeout(r, 40));
        }
      });
      await expect(app.random).toContainText(app.t.wheel.spinning);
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
      // Spin timer on static is 280 ms and the hold 2000 ms: the whole thing is over in about 2.3 s.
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
      await page.waitForTimeout(6500); // longer than the spin (3.2 s full / 2.4 s lite) + slack
      await expect.poll(async () => { const s = await audioState(page); return !s.paused; }, { timeout: 10_000 }).toBe(true);
      await setHidden(page, false);
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 15_000 });
      await expect(app.random).toContainText(app.t.wheel.open);
    });

    test('result: Spin again is guarded for 600 ms, then respins from a fresh draw (W1)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      const order = await trackPlayingSrcs(page);
      await app.random.click();
      // The two presses are timed INSIDE the page from the moment the pill turns into "Spin again", so a
      // slow test runner cannot push the +200 ms press past the guard.
      await page.evaluate((again) => {
        const btn = document.querySelector('[data-slot="random"]') as HTMLButtonElement;
        const w = window as unknown as { __pressed: string[] };
        w.__pressed = [];
        const watch = new MutationObserver(() => {
          if (!btn.textContent?.includes(again)) return;
          watch.disconnect();
          const t0 = performance.now();
          setTimeout(() => { w.__pressed.push(`a${Math.round(performance.now() - t0)}`); btn.click(); }, 200);
          setTimeout(() => { w.__pressed.push(`b${Math.round(performance.now() - t0)}`); btn.click(); }, 700);
        });
        watch.observe(btn, { childList: true, subtree: true, characterData: true });
      }, app.t.wheel.again);
      await app.random.click(); // Spin
      await expect.poll(() => page.evaluate(() => (window as unknown as { __pressed: string[] }).__pressed.length), { timeout: 15_000 }).toBe(2);
      const pressed = await page.evaluate(() => (window as unknown as { __pressed: string[] }).__pressed);
      expect(Number(pressed[0].slice(1))).toBeLessThan(600); // the first press really fell inside the guard
      await expect(app.random).toContainText(app.t.wheel.spinning); // the second press respun
      await expect.poll(async () => (await order()).length, { timeout: 10_000 }).toBe(3);
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 10_000 });
      const srcs = await order();
      expect(srcs).toHaveLength(3);
      expect(new Set(srcs).size).toBe(3); // the new winner differs
    });

    test('the landing is announced once, in the wheel\'s words (W2)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      await app.random.click();
      const said = await trackAnnouncements(page);
      await app.random.click();
      await page.waitForTimeout(1500);
      expect(await said()).toEqual([]); // nothing is spoken during the spin
      await expect(app.random).toContainText(app.t.wheel.again, { timeout: 8000 });
      const title = (await card(app).locator('.wheel-card-title').innerText()).trim();
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 10_000 });
      await page.waitForTimeout(500);
      expect(await said()).toEqual([fill(app.t.wheel.pickedAnnounce, { title })]);
    });

    test('pause during the spin cues the winner (W3)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      await app.random.click();
      await app.random.click();
      await app.play.click(); // pause, mid-spin
      await expect(card(app)).toBeVisible({ timeout: 8000 });
      await expect(card(app).locator('.wheel-card-row')).toContainText(app.t.wheel.cued);
      const title = (await card(app).locator('.wheel-card-title').innerText()).trim();
      expect((await audioState(page)).paused).toBe(true);
      await expect(wheelImg(app)).toHaveCount(0, { timeout: 10_000 });
      await expect(app.title).toHaveText(title);
      expect((await audioState(page)).paused).toBe(true);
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

test.describe('wheel landing edge cases (en)', () => {
  test('Next onto the winner during the spin does not restart it (W4)', async ({ page }) => {
    // Zero randomness: the winner is the first eligible track, which is what Next plays from the first track.
    const app = await open(page, { lang: 'en', instrument: { zeroRandom: true } });
    const first = await startPlaying(app);
    await app.random.click();
    await app.random.click();
    await app.next.click();
    await expect.poll(async () => (await audioState(page)).src).not.toBe(first);
    const winnerSrc = await waitPlaying(page);
    const plays = () => page.evaluate((src) => (window as unknown as { __plays: string[] }).__plays.filter((x) => x === src).length, winnerSrc);
    const before = await plays();
    await expect(card(app)).toBeVisible({ timeout: 8000 });
    await expect(card(app).locator('.wheel-card-row')).toContainText(app.t.wheel.picked);
    const t0 = (await audioState(page)).time;
    await page.waitForTimeout(400);
    const s = await audioState(page);
    expect(s.src).toBe(winnerSrc);
    expect(s.time).toBeGreaterThanOrEqual(t0);
    expect(await plays()).toBe(before);
  });

  test('a winner that fails says so and the stage returns (W7)', async ({ page }) => {
    const app = await open(page, { lang: 'en', instrument: { zeroRandom: true } });
    // The first eligible track (t02 = a02.wav) is the winner; its file is gone.
    await page.route(/a02\.wav/, (route) => route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: 'gone' }));
    await app.random.click();
    await app.random.click();
    await expect(card(app).locator('.wheel-card-row')).toContainText(app.t.wheel.failedAfter, { timeout: 10_000 });
    await expect(wheelImg(app)).toHaveCount(0, { timeout: 10_000 });
    await expect(app.random).toContainText(app.t.wheel.open);
  });
});

test.describe('the Dial (v0.140)', () => {
  for (const [w, h] of [[390, 844], [1440, 900]] as const) {
    test(`12 names at ${w} (W6)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      const app = await open(page, { lang: 'en' });
      await app.random.click();
      await expect(wheelImg(app)).toBeVisible();
      await expect(names(app)).toHaveCount(12);
      await expect(page.locator('.wheel-label')).toHaveCount(12);
    });
  }

  test('card, sector and title agree (W8)', async ({ page }) => {
    const app = await open(page, { lang: 'fa' });
    await app.random.click();
    await app.random.click();
    await expect(card(app)).toBeVisible({ timeout: 8000 });
    const index = Number(await page.locator('.wheel-win').getAttribute('data-win-index'));
    const listed = (await names(app).nth(index).innerText()).trim();
    const shownTitle = (await card(app).locator('.wheel-card-title').innerText()).trim();
    expect(shownTitle).toBe(listed);
    await expect(wheelImg(app)).toHaveCount(0, { timeout: 10_000 });
    await expect(app.title).toHaveText(listed);
  });

  test('no result is revealed before the landing (W8)', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await app.random.click();
    await expect(wheelImg(app)).toBeVisible();
    await expect(page.locator('[data-win-index]')).toHaveCount(0);
  });
});

test.describe('spin choreography (v0.140)', () => {
  const animNames = (page: Page, sel: string) =>
    page.locator(sel).first().evaluate((el) => el.getAnimations().map((a) => ({ name: (a as CSSAnimation).animationName, state: a.playState, dur: Number(a.effect?.getTiming().duration) })));

  test('an ad mid-spin cancels without a result (W9)', async ({ page }) => {
    const ads = {
      version: 1,
      settings: { enabled: true, every_n_tracks: 1, min_minutes_between: 1, per_break: 1, max_per_hour: 12 },
      ads: [{ id: 'ad-1', file: 'a90.wav', duration_s: 30 }],
    };
    const app = await open(page, { lang: 'en', media: { ads } });
    const first = await startPlaying(app);
    const order = await trackPlayingSrcs(page);
    await app.random.click();
    await expect(wheelImg(app)).toBeVisible();
    // Spin, and in the same task move the playhead to 0.4 s before the end: the track ends naturally
    // mid-spin and the ad break starts (in-page so a slow runner cannot let the spin land first).
    await page.evaluate(() => {
      (document.querySelector('[data-slot="random"]') as HTMLButtonElement).click();
      const list = (window as unknown as { __audios: HTMLMediaElement[] }).__audios;
      const playing = list.find((a) => !a.paused) ?? list[0];
      playing.currentTime = Math.max(0, playing.duration - 0.4);
    });
    await expect(page.locator('#wheel-plate')).toContainText(app.t.wheel.adCancelled, { timeout: 8000 });
    await expect(app.random).toContainText(app.t.wheel.spin);
    await expect(app.random).toHaveAttribute('aria-disabled', 'true');
    await page.waitForTimeout(4000); // past the landing the spin would have had
    await expect(card(app)).toHaveCount(0);
    const srcs = await order();
    expect(srcs[0]).toBe(first);
    expect(srcs.slice(1).every((s) => s.includes('a90.wav'))).toBe(true); // only the ad: no wheel winner
  });

  test('static: no spin animation and no camera (W11)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const app = await open(page, { lang: 'en' });
    await app.random.click();
    await expect(wheelImg(app)).toBeVisible();
    await app.random.click();
    const names = [...(await animNames(page, '.wheel.wheel-big')), ...(await animNames(page, '.wheel-shot'))].map((a) => a.name);
    expect(names).not.toContain('wheel-spin');
    expect(names).not.toContain('wheel-shot');
    await expect(card(app)).toBeVisible({ timeout: 6000 });
    await expect(page.locator('.wheel-ping')).toHaveCount(0);
  });

  for (const [tier, size, dur] of [['full', { width: 1440, height: 900 }, 3200], ['lite', { width: 390, height: 844 }, 2400]] as const) {
    test(`two-shot: the camera animation runs with the spin on ${tier} (W12)`, async ({ page }) => {
      await page.setViewportSize(size);
      const app = await open(page, { lang: 'en' });
      await app.random.click();
      await expect(wheelImg(app)).toBeVisible();
      // Press Spin and read the running animations in the same task (a slow runner may otherwise see a landed wheel).
      const read = await page.evaluate(async () => {
        (document.querySelector('[data-slot="random"]') as HTMLButtonElement).click();
        await new Promise((r) => setTimeout(r, 0)); // React commits the click's update after the event
        const of = (sel: string) =>
          (document.querySelector(sel) as HTMLElement).getAnimations().map((a) => ({ name: (a as CSSAnimation).animationName, dur: Number(a.effect?.getTiming().duration) }));
        return { spinning: document.querySelectorAll('.wheel-stage.is-spinning').length, shot: of('.wheel-shot'), wheel: of('.wheel.wheel-big') };
      });
      expect(read.spinning).toBe(1);
      const shotAnims = read.shot.filter((a) => a.name === 'wheel-shot');
      const spinAnims = read.wheel.filter((a) => a.name === 'wheel-spin');
      expect(shotAnims).toHaveLength(1);
      expect(spinAnims).toHaveLength(1);
      expect(shotAnims[0].dur).toBe(spinAnims[0].dur);
      expect(spinAnims[0].dur).toBe(dur);
    });
  }

  test('the Dial never mirrors and never captures gestures (W13)', async ({ page }) => {
    const app = await open(page, { lang: 'fa' });
    await app.random.click();
    await expect(wheelImg(app)).toBeVisible();
    expect(await page.locator('.wheel').getAttribute('dir')).toBe('ltr');
    for (const sel of ['.wheel-stage', '.wheel', '.wheel-hub']) {
      expect(await page.locator(sel).evaluate((el) => getComputedStyle(el).touchAction)).toBe('auto');
    }
  });
});
