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
