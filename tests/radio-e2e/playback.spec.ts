/** Transport, seek, like / dislike (criteria 8, 12, 13, 14, 15, 38). */
import { expect, test } from '@playwright/test';
import { audioState, digit, open, partRe, pressedRows, rowNames, seekAudioTo, startPlaying, waitPlaying, rect, type Lang } from './helpers';

for (const lang of ['en', 'fa'] as Lang[]) {
  test.describe(`playback (${lang})`, () => {
    test('PLAY starts audio; the glyph (label) flips on the press, Pause stops it', async ({ page }) => {
      const app = await open(page, { lang });
      await expect(app.play).toHaveAccessibleName(app.t.player.start); // before the first press (transport.tsx)
      await expect(page.locator('#hero-stage')).toBeVisible();
      expect((await audioState(page)).count).toBe(0); // nothing downloads before the press
      await app.play.click();
      await expect(app.play).toHaveAccessibleName(app.t.player.pause); // intent shown at once (criterion 8)
      await waitPlaying(page);
      await app.play.click();
      await expect(app.play).toHaveAccessibleName(app.t.player.play);
      await expect.poll(async () => (await audioState(page)).paused).toBe(true);
    });

    test('Next and Previous change the track; the hero title follows', async ({ page }) => {
      const app = await open(page, { lang });
      const first = await startPlaying(app);
      const t1 = await app.title.innerText();
      await app.next.click();
      await expect.poll(async () => (await audioState(page)).src).not.toBe(first);
      await waitPlaying(page);
      await expect.poll(() => app.title.innerText()).not.toBe(t1);
      // Previous restarts the current track once it is past 3 s (player.tsx prev); stay under that.
      await seekAudioTo(page, 0);
      await app.prev.click();
      await expect.poll(async () => (await audioState(page)).src).toBe(first);
    });

    test('seek: slider arrow moves the playhead 10 s on a 40 s song; seek buttons exist', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      await app.slider.focus();
      const before = (await audioState(page)).time;
      // Forward is inline-end: Right in en, Left in fa (D18, owner decision 2).
      await page.keyboard.press(lang === 'fa' ? 'ArrowLeft' : 'ArrowRight');
      await expect.poll(async () => (await audioState(page)).time).toBeGreaterThan(before + 8);
      // Back is measured from where the forward press landed (the song keeps playing in between).
      const mid = (await audioState(page)).time;
      await app.slider.focus();
      await page.keyboard.press(lang === 'fa' ? 'ArrowRight' : 'ArrowLeft');
      await expect.poll(async () => (await audioState(page)).time).toBeLessThan(mid - 5);
      // Buttons (names from i18n: "Back {n} seconds" / "Forward {n} seconds").
      // Exact names for a song: the step is 10 s (the dock's copies are outside the hero).
      await expect(app.hero.getByRole('button', { name: app.t.player.seekBack.replace('{n}', digit(10, lang)), exact: true })).toBeVisible();
      await expect(app.hero.getByRole('button', { name: app.t.player.seekForward.replace('{n}', digit(10, lang)), exact: true })).toBeVisible();
    });

    test('slider value text is spoken words, not digits with colons (criterion 38)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      const v = await app.slider.getAttribute('aria-valuetext');
      expect(v).toBeTruthy();
      expect(v).not.toMatch(/\d:\d\d/);
    });

    test('long mix: slider step is 30 s, PageDown 300 s (criterion 12)', async ({ page }) => {
      // The share link cues the mix (TrackPage); the hero, and its slider, live on the home route only.
      const app = await open(page, { lang, hash: '#/track/mix-58' });
      await expect(page.getByRole('button', { name: app.t.app.playThisTrack })).toBeVisible();
      await page.evaluate(() => (location.hash = '#/'));
      await app.play.click();
      await waitPlaying(page);
      await expect.poll(async () => (await audioState(page)).duration).toBeGreaterThan(3000);
      await seekAudioTo(page, 600);
      await app.slider.focus();
      const t0 = (await audioState(page)).time;
      await page.keyboard.press(lang === 'fa' ? 'ArrowLeft' : 'ArrowRight');
      await expect.poll(async () => Math.round((await audioState(page)).time - t0)).toBeGreaterThanOrEqual(28);
      const t1 = (await audioState(page)).time;
      await page.keyboard.press('PageUp');
      await expect.poll(async () => Math.round((await audioState(page)).time - t1)).toBeGreaterThanOrEqual(290);
    });

    test('like and dislike are toggle buttons; pressing one releases the other (criterion 38)', async ({ page }) => {
      const app = await open(page, { lang });
      await expect(app.like).toHaveAttribute('aria-pressed', 'false');
      await expect(app.dislike).toHaveAttribute('aria-pressed', 'false');
      await app.like.click();
      await expect(app.like).toHaveAttribute('aria-pressed', 'true');
      await app.dislike.click();
      await expect(app.dislike).toHaveAttribute('aria-pressed', 'true');
      await expect(app.like).toHaveAttribute('aria-pressed', 'false');
    });

    test('dislike while playing skips at once; Undo returns to the track near the old position (criterion 13)', async ({ page }) => {
      const app = await open(page, { lang });
      const first = await startPlaying(app);
      await seekAudioTo(page, 12);
      await expect.poll(async () => (await audioState(page)).time).toBeGreaterThan(11.5);
      await app.dislike.click();
      await expect.poll(async () => (await audioState(page)).src).not.toBe(first);
      await expect(page.getByText(app.t.app.dislikedToast)).toBeVisible(); // GUESS: toast text is the live copy
      await page.getByRole('button', { name: app.t.app.undo }).click();
      await expect.poll(async () => (await audioState(page)).src).toBe(first);
      await expect.poll(async () => Math.abs((await audioState(page)).time - 12)).toBeLessThan(3);
      await expect(app.dislike).toHaveAttribute('aria-pressed', 'false');
    });

    test('dislike while paused marks the track but does not start audio (criterion 13)', async ({ page }) => {
      const app = await open(page, { lang });
      await app.dislike.click();
      await expect(app.dislike).toHaveAttribute('aria-pressed', 'true');
      await page.waitForTimeout(500);
      const s = await audioState(page);
      expect(s.count === 0 || s.paused).toBe(true);
    });

    test('a disliked track never appears in Up next; it still plays from search (criterion 14)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      const nowTitle = (await app.title.innerText()).trim();
      await app.dislike.click(); // skips; the old track is now hidden
      await waitPlaying(page);
      const names = await rowNames(app);
      for (const n of names) expect(n).not.toContain(nowTitle);
      // It is listed under "Hidden from rotation" with a restore control (GUESS: on the library route).
      await page.evaluate(() => (location.hash = '#/library'));
      const hidden = page.getByRole('button', { name: partRe(app.t.app.hiddenList) });
      await expect(hidden).toBeVisible();
      await hidden.click(); // a closed disclosure (HiddenList in views.tsx)
      await expect(page.getByRole('button', { name: partRe(app.t.app.restore) }).first()).toBeVisible();
    });

    test('dislike in a 1-track category hands over to All music with a toast (criterion 15)', async ({ page }) => {
      const app = await open(page, { lang, hash: '#/station/chill' });
      await page.getByRole('button', { name: app.t.discover.playInOrder }).click(); // StationPage (views.tsx)
      await waitPlaying(page);
      await page.evaluate(() => (location.hash = '#/')); // like / dislike live in the hero (home route)
      await app.dislike.click();
      await expect(page.getByText(app.t.player.playingFromAll)).toBeVisible();
      await waitPlaying(page);
      await expect(page.getByText(app.t.player.allMusic).first()).toBeVisible(); // station chip reads All music
    });

    test('end of a 1-track station continues in All music instead of going silent (criterion 15)', async ({ page }) => {
      const app = await open(page, { lang });
      // Tile play button name is app.playStationNamed (spec 5.7; GUESS).
      await page.getByRole('button', { name: app.t.app.playStationNamed.replace('{name}', lang === 'fa' ? 'چیل' : 'Chill') }).click();
      const first = await waitPlaying(page);
      await seekAudioTo(page, 39.4);
      await expect.poll(async () => { const s = await audioState(page); return s.src !== first && !s.paused; }, { timeout: 15_000 }).toBe(true);
    });
  });
}

test('rows keep their position while a track plays (no layout jump on play)', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  const before = await rect(app.rows.first());
  await startPlaying(app);
  const after = await rect(app.rows.first());
  expect(Math.abs(before.y - after.y)).toBeLessThan(1.5);
  expect((await pressedRows(app)).every((p) => !p)).toBe(true);
});

// ---- v0.140 warm next (spec 8A, P1 to P4, P6). `standbySrc` = the paused spare element's src (helpers.audioState).
const file = (u: string) => decodeURIComponent(u.split('?')[0].split('/').pop() ?? '');

test.describe('warm next (v0.140)', () => {
  test('the standby holds the next track after the safety buffer (P1)', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await startPlaying(app);
    await expect.poll(async () => (await audioState(page)).standbySrc, { timeout: 5000 }).not.toBe('');
    const warm = file((await audioState(page)).standbySrc);
    const before = (await audioState(page)).src;
    await app.next.click();
    await expect.poll(async () => (await audioState(page)).src).not.toBe(before);
    await waitPlaying(page);
    expect(file((await audioState(page)).src)).toBe(warm);
  });

  test('works in shuffle and chains on Next (P2)', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await startPlaying(app);
    await app.hero.getByRole('button', { name: app.t.player.shuffle }).click();
    const plays: string[] = [];
    for (let i = 0; i < 2; i++) {
      // The warm target follows the shuffled queue (the 1.5 s debounce re-checks after the queue changed).
      const current = file((await audioState(page)).src);
      await expect.poll(async () => { const w = file((await audioState(page)).standbySrc); return w !== '' && w !== current; }, { timeout: 8000 }).toBe(true);
      const warm = file((await audioState(page)).standbySrc);
      await app.next.click();
      await expect.poll(async () => file((await audioState(page)).src)).toBe(warm);
      await waitPlaying(page);
      plays.push(warm);
    }
    expect(new Set(plays).size).toBe(2); // the chain moved on to a third track
  });

  /** ms from the Next click to the first `playing` event of any element. */
  async function timeNext(page: import('@playwright/test').Page, next: import('@playwright/test').Locator): Promise<number> {
    await page.evaluate(() => {
      const w = window as unknown as { __allAudios: HTMLMediaElement[]; __t0: number; __t1: number };
      w.__t0 = 0;
      w.__t1 = 0;
      document.addEventListener('click', () => (w.__t0 = performance.now()), { capture: true, once: true });
      for (const a of w.__allAudios) a.addEventListener('playing', () => { if (w.__t0 && !w.__t1) w.__t1 = performance.now(); }, { once: true });
    });
    await next.click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __t1: number }).__t1), { timeout: 15_000 }).toBeGreaterThan(0);
    return page.evaluate(() => { const w = window as unknown as { __t0: number; __t1: number }; return w.__t1 - w.__t0; });
  }

  test('a warm Next is faster than a cold one (P3)', async ({ browser }) => {
    test.setTimeout(120_000); // two pages, every media response held 800 ms
    // Cold: Data Saver on (no warming). Every media request waits 800 ms at the host.
    const cold = await browser.newPage();
    const a = await open(cold, { lang: 'en', instrument: { saveData: true }, media: { delayMs: 800 } });
    await startPlaying(a);
    await cold.waitForTimeout(2000);
    expect((await audioState(cold)).standbySrc).toBe('');
    expect(await timeNext(cold, a.next)).toBeGreaterThanOrEqual(800);
    await cold.close();
    // Warm.
    const warm = await browser.newPage();
    const b = await open(warm, { lang: 'en', media: { delayMs: 800 } });
    await startPlaying(b);
    await expect.poll(async () => (await audioState(warm)).standbySrc, { timeout: 8000 }).not.toBe('');
    // Let the standby finish buffering (40 s fixture, one response).
    await expect.poll(() => warm.evaluate(() => {
      const w = window as unknown as { __allAudios: HTMLMediaElement[] };
      const s = w.__allAudios.find((x) => x.paused && x.getAttribute('src'));
      return s ? s.readyState : 0;
    }), { timeout: 8000 }).toBeGreaterThanOrEqual(3);
    expect(await timeNext(warm, b.next)).toBeLessThan(400);
    await warm.close();
  });

  test('Data Saver turns warming off (P4)', async ({ page }) => {
    const app = await open(page, { lang: 'en', instrument: { saveData: true } });
    await startPlaying(app);
    await page.waitForTimeout(5000);
    expect((await audioState(page)).standbySrc).toBe('');
  });

  test('no warming until the current track is safe (P6)', async ({ page }) => {
    // The long mix, with the link stalling after ~29 s of audio: never 30 s ahead, never fully buffered.
    // (A cut at 20 s left Chrome at readyState 0: its first read wants more than 160 KB.)
    const app = await open(page, { lang: 'en', hash: '#/track/mix-58', ready: false, media: { stallAfterBytes: 44 + 8000 * 29 } });
    await expect(page.getByRole('button', { name: app.t.app.playThisTrack })).toBeVisible();
    await page.evaluate(() => (location.hash = '#/'));
    await app.play.click();
    await waitPlaying(page);
    await page.waitForTimeout(4000);
    expect((await audioState(page)).standbySrc).toBe('');
  });
});
