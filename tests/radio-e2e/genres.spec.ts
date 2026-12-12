/** Genres (criterion 43) and the owner's English genre name "International dance". */
import { expect, test } from '@playwright/test';
import { open, dict, type Lang } from './helpers';

const BUILT_IN = ['persianDance', 'foreignDance', 'love', 'hipHop', 'deepHouse', 'gym', 'instrumental'] as const;

// GUESS: the genres section is the one headed t.genres.title; the "On the way" panel is the element headed t.genres.soonTitle.
const genresSection = (page: import('@playwright/test').Page, title: string) =>
  page.getByRole('heading', { name: title, exact: true }).locator('xpath=ancestor::section[1]');

test('English copy: the foreign dance genre is "International dance"', () => {
  expect(dict.en.genres.foreignDance).toBe('International dance');
});

for (const lang of ['en', 'fa'] as Lang[]) {
  test.describe(`genres (${lang})`, () => {
    test('today-like manifest: All music + four manifest categories live, all seven built-ins under "On the way", not focusable, not links', async ({ page }) => {
      const app = await open(page, { lang, variant: 'today' });
      const section = genresSection(page, app.t.genres.title);
      await expect(section).toBeVisible();
      await expect(section.getByText(app.t.player.allMusic).first()).toBeVisible();
      for (const name of lang === 'en' ? ['Chill', 'Irani Party', 'Persian pop', 'Foreign Selection'] : ['چیل', 'ایرانی شاد', 'پاپ فارسی', 'Foreign Selection']) {
        await expect(section.getByText(name).first()).toBeVisible();
      }
      const soon = page.getByRole('heading', { name: app.t.genres.soonTitle, exact: true }).locator('xpath=ancestor::*[self::section or self::div][1]');
      await expect(soon).toBeVisible();
      await expect(soon.getByText(app.t.genres.soonNote)).toBeVisible();
      for (const key of BUILT_IN) await expect(soon.getByText(app.t.genres[key], { exact: true }).first()).toBeVisible();
      const items = soon.getByRole('listitem');
      await expect(items).toHaveCount(7);
      await expect(soon.locator('a, button, [tabindex]:not([tabindex="-1"])')).toHaveCount(0);
    });

    test('rich manifest: tagged built-ins are live tiles directly after All music; the rest stay under "On the way"', async ({ page }) => {
      const app = await open(page, { lang, variant: 'rich' });
      const section = genresSection(page, app.t.genres.title);
      // Live in the fixture: foreign-dance (5), gym (1), love (3). Empty: persian-dance, hip-hop, deep-house, instrumental.
      const live = lang === 'en' ? ['International dance', 'Gym', 'Love'] : [app.t.genres.foreignDance, app.t.genres.gym, app.t.genres.love];
      for (const name of live) await expect(section.getByText(name, { exact: true }).first()).toBeVisible();
      const soon = page.getByRole('heading', { name: app.t.genres.soonTitle, exact: true }).locator('xpath=ancestor::*[self::section or self::div][1]');
      await expect(soon.getByRole('listitem')).toHaveCount(4);
      for (const key of ['persianDance', 'hipHop', 'deepHouse', 'instrumental'] as const) {
        await expect(soon.getByText(app.t.genres[key], { exact: true }).first()).toBeVisible();
      }
      // The live gym tile plays its single track.
      await section.getByRole('button', { name: app.t.app.playStationNamed.replace('{name}', app.t.genres.gym) }).click();
      await expect(page.locator('#player h1.hero-title')).toContainText('Iron Pulse');
    });

    test('a tile body links to the station page, its play button is a sibling (spec 5.7)', async ({ page }) => {
      const app = await open(page, { lang, variant: 'rich' });
      const section = genresSection(page, app.t.genres.title);
      const link = section.locator('a[href*="#/station/"]').first();
      await expect(link).toBeVisible();
      await expect(link.locator('button')).toHaveCount(0); // never nested
    });

    test('hand-typed #/station/<empty genre> shows the empty notice and a way out', async ({ page }) => {
      const app = await open(page, { lang, variant: 'today', hash: '#/station/gym', ready: false });
      await expect(page.getByText(app.t.genres.soonBody)).toBeVisible();
      await expect(page.getByRole('button', { name: app.t.player.playAll }).or(page.getByRole('link', { name: app.t.player.playAll }))).toBeVisible();
    });
  });
}
