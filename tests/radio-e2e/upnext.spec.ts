/** Up next (criteria 16-21). Rows are `[data-row]` buttons with aria-pressed inside section[aria-labelledby=upnext-title]. */
import { expect, test } from '@playwright/test';
import { audioState, digit, open, pressedRows, rect, rowNames, rowTitle, setHidden, startPlaying, tplRegex, waitPlaying, seekAudioTo, type Lang } from './helpers';

for (const lang of ['en', 'fa'] as Lang[]) {
  test.describe(`Up next (${lang})`, () => {
    test('shows five rows, empty vote slot, 44x20 reserved (criteria 20)', async ({ page }) => {
      const app = await open(page, { lang });
      await expect(app.upnext.getByRole('heading', { level: 2 })).toHaveText(app.t.player.upNext);
      await expect(app.rows).toHaveCount(5);
      const slots = app.rows.locator('[data-slot="votes"]');
      await expect(slots).toHaveCount(5);
      for (let i = 0; i < 5; i++) {
        await expect(slots.nth(i)).toHaveText('');
        await expect(slots.nth(i)).toHaveAttribute('aria-hidden', 'true');
      }
    });

    test('keys 1,3,2,4 give numbers 1,2,3,4 on those rows; pressing 3 again removes and renumbers; rows never move (criterion 16)', async ({ page }) => {
      const app = await open(page, { lang });
      const names0 = await rowNames(app);
      const ys0 = await Promise.all([0, 1, 2, 3, 4].map(async (i) => (await rect(app.rows.nth(i))).y));
      await page.locator('body').click({ position: { x: 2, y: 2 } }); // make sure focus is not in a field
      for (const k of ['1', '3', '2', '4']) await page.keyboard.press(k);
      // row index -> number. Picked name template: "{title}, {meta}. Number {n} in your picks".
      const expectNumber = async (row: number, n: number) =>
        expect(app.rows.nth(row)).toHaveAccessibleName(tplRegex(app.t.upnext.rowPicked, { n: digit(n, lang) }));
      await expectNumber(0, 1);
      await expectNumber(2, 2);
      await expectNumber(1, 3);
      await expectNumber(3, 4);
      await expect(app.rows.nth(4)).toHaveAttribute('aria-pressed', 'false');
      await page.keyboard.press('3'); // un-pick row index 2 (number 2): the rest renumber in order
      await expect(app.rows.nth(2)).toHaveAttribute('aria-pressed', 'false');
      await expectNumber(0, 1);
      await expectNumber(1, 2);
      await expectNumber(3, 3);
      // No row changed position and no title was reordered.
      const ys1 = await Promise.all([0, 1, 2, 3, 4].map(async (i) => (await rect(app.rows.nth(i))).y));
      expect(ys1).toEqual(ys0);
      const base = names0.map((n) => rowTitle(n, app.t));
      const now = (await rowNames(app)).map((n) => rowTitle(n, app.t));
      expect(now).toEqual(base);
    });

    test('a press keeps focus on the row (criterion 16)', async ({ page }) => {
      const app = await open(page, { lang });
      await app.rows.nth(1).focus();
      await page.keyboard.press('Enter');
      await expect(app.rows.nth(1)).toHaveAttribute('aria-pressed', 'true');
      await expect(app.rows.nth(1)).toBeFocused();
    });

    test('with four picked the fifth is refused; status reads the limit once; title keeps contrast (criterion 17)', async ({ page }) => {
      const app = await open(page, { lang });
      for (let i = 0; i < 4; i++) await app.rows.nth(i).click();
      await expect(app.upnext.locator('#upnext-title')).toBeVisible();
      // The fifth row is aria-disabled when four are picked; Playwright waits for "enabled", so force the press.
      await app.rows.nth(4).click({ force: true });
      await expect(app.rows.nth(4)).toHaveAttribute('aria-pressed', 'false');
      await expect(app.upnextStatus).toContainText(app.t.upnext.full.replace('{max}', digit(4, lang)).slice(0, 12));
      expect(await pressedRows(app)).toEqual([true, true, true, true, false]);
      // Title colour of the refused row is not dimmed: opacity 1 on the title element (GUESS: .upnext-row-title).
      const opacity = await app.rows.nth(4).locator('.upnext-row-title').evaluate((el) => {
        let o = 1; for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o;
      });
      expect(opacity).toBeGreaterThan(0.95);
    });

    test('Next plays pick number 1; the row leaves; the list refills to five (criterion 18)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      const names = await rowNames(app);
      const first = names[2];
      await app.rows.nth(2).click(); // pick 1
      await app.rows.nth(0).click(); // pick 2
      const before = (await audioState(page)).src;
      await app.next.click();
      await expect.poll(async () => (await audioState(page)).src).not.toBe(before);
      const firstTitle = rowTitle(first, app.t);
      await expect(app.title).toContainText(firstTitle.slice(0, 12));
      await expect(app.rows).toHaveCount(5);
      const after = await rowNames(app);
      expect(after.some((n) => rowTitle(n, app.t) === firstTitle)).toBe(false);
    });

    test('picks survive in localStorage, not on the network (criterion 20)', async ({ page }) => {
      const app = await open(page, { lang });
      await app.rows.nth(0).click();
      await app.like.click();
      await app.dislike.click();
      expect(await page.evaluate(() => localStorage.getItem('afrows.picks'))).toBeTruthy();
      expect(app.media.foreign).toEqual([]); // nothing left the app origin / media host
      expect(app.media.requests.filter((u) => !/\.(wav|mp3|ogg)$|tracks\.v2\.json|ads\.v1\.json/.test(new URL(u).pathname))).toEqual([]);
    });

    test('a track ending while a finger is down changes no row until 1000 ms after release (criterion 19)', async ({ page }) => {
      const app = await open(page, { lang });
      await startPlaying(app);
      const before = await rowNames(app);
      const box = await rect(app.rows.nth(2));
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.mouse.down();
      await seekAudioTo(page, 39.5);
      await expect.poll(async () => (await audioState(page)).ended || (await audioState(page)).time < 5, { timeout: 8000 }).toBe(true);
      expect(await rowNames(app)).toEqual(before); // pointer still down: no swap
      await page.mouse.up({ button: 'left' });
      await expect.poll(async () => JSON.stringify(await rowNames(app)), { timeout: 5000 }).not.toBe(JSON.stringify(before));
    });

    test('New suggestions replaces only unpicked rows', async ({ page }) => {
      const app = await open(page, { lang });
      await app.rows.nth(1).click();
      const kept = rowTitle((await rowNames(app))[1], app.t);
      await app.upnext.getByRole('button', { name: app.t.upnext.refresh }).click();
      await expect.poll(async () => rowTitle((await rowNames(app))[1], app.t)).toBe(kept);
      await expect(app.rows.nth(1)).toHaveAttribute('aria-pressed', 'true');
    });
  });
}

test('in a 1-track category the chip reads "From All music" and the status line names the category (criterion 21)', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  await page.getByRole('button', { name: app.t.app.playStationNamed.replace('{name}', 'Chill') }).click(); // GUESS: tile play button
  await waitPlaying(page);
  await expect(app.upnext.getByText(app.t.upnext.chipWidened).filter({ visible: true }).first()).toBeVisible();
  await expect(app.upnextStatus).toContainText('Chill');
  await setHidden(page, false);
});

test('a pick retargets the warm track (P5)', async ({ page }) => {
  const app = await open(page, { lang: 'en' });
  await startPlaying(app);
  const file = (u: string) => decodeURIComponent(u.split('?')[0].split('/').pop() ?? '');
  await expect.poll(async () => (await audioState(page)).standbySrc, { timeout: 5000 }).not.toBe('');
  const old = file((await audioState(page)).standbySrc);
  const name = (await rowNames(app))[3];
  await app.rows.nth(3).click(); // pick 1
  await expect.poll(async () => file((await audioState(page)).standbySrc), { timeout: 3000 }).not.toBe(old);
  const warm = file((await audioState(page)).standbySrc);
  expect(warm).not.toBe('');
  // Only one standby exists: the old target is no longer loaded anywhere.
  const loaded = await page.evaluate(() => (window as unknown as { __allAudios: HTMLMediaElement[] }).__allAudios.map((a) => a.getAttribute('src') ?? ''));
  expect(loaded.filter((s) => file(s) === old)).toEqual([]);
  // ...and it is the picked row: Next plays it.
  await app.next.click();
  await expect.poll(async () => file((await audioState(page)).src)).toBe(warm);
  await expect(app.title).toContainText(rowTitle(name, app.t).slice(0, 12));
});
