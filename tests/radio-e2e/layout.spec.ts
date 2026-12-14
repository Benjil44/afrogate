/**
 * Layout, fold and shell (spec section 11 criteria 1-7, 40, 41, 6).
 * Selectors that come from the build log / current source are noted; anything else is a GUESS.
 */
import { expect, test } from '@playwright/test';
import { dict, open, rect, type Lang } from './helpers';

const LANGS: Lang[] = ['fa', 'en'];

test.describe('document title (criterion 41)', () => {
  for (const lang of LANGS) {
    test(`English title with ?lang=${lang}`, async ({ page }) => {
      await open(page, { lang });
      await expect(page).toHaveTitle('Afrows Radio: Persian music & DJ mixes');
      expect(dict[lang].documentTitle).toBe('Afrows Radio: Persian music & DJ mixes');
    });
    test(`static index.html <title> is English before the script runs (?lang=${lang})`, async ({ request }) => {
      const html = await (await request.get(`/?lang=${lang}`)).text();
      expect(html).toMatch(/<title>\s*Afrows Radio: Persian music (&|&amp;) DJ mixes\s*<\/title>/);
    });
  }
});

test.describe('hero above the fold, desktop 1440x900 (criteria 4, 7)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  for (const lang of LANGS) {
    test(`${lang}: hero through actions visible, four Up next rows visible`, async ({ page }) => {
      const app = await open(page, { lang });
      const hero = await rect(app.hero);
      expect(hero.y).toBeLessThan(120);
      await expect(app.play).toBeInViewport({ ratio: 1 });
      await expect(app.next).toBeInViewport({ ratio: 1 });
      await expect(app.random).toBeInViewport({ ratio: 1 });
      const disc = await rect(page.locator('#hero-stage')); // lib/ids.ts HERO_STAGE_ID
      expect(disc.h).toBeGreaterThanOrEqual(300);
      for (let i = 0; i < 4; i++) await expect(app.rows.nth(i)).toBeInViewport({ ratio: 1 });
    });
  }
});

test.describe('hero above the fold, phone 360x640 (criteria 1, 7)', () => {
  test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  for (const lang of LANGS) {
    test(`${lang}: player at the top, no tab bar, disc >= 200, first row fully visible`, async ({ page }) => {
      const app = await open(page, { lang });
      const disc = await rect(page.locator('#hero-stage'));
      expect(disc.w).toBeGreaterThanOrEqual(200 - 1);
      expect(disc.y).toBeLessThan(80); // directly under the 44px top bar
      await expect(app.play).toBeInViewport({ ratio: 1 });
      await expect(app.next).toBeInViewport({ ratio: 1 });
      await expect(app.random).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#upnext-title')).toBeInViewport({ ratio: 1 });
      await expect(app.rows.first()).toBeInViewport({ ratio: 1 }); // one full 64px row above the fold
      // No bottom tab bar, sidebar, player sheet (GUESS: by class/role names of the deleted shell).
      await expect(page.locator('.tabbar, .sidebar, nav.tab-bar, [role="tablist"], .player-sheet')).toHaveCount(0);
      // Nothing fixed to the bottom while the hero transport is on screen (dock absent).
      await expect(app.dock.and(page.locator('.is-shown'))).toHaveCount(0);
      // Targets are at least 44px.
      for (const l of [app.play, app.next, app.prev, app.like, app.dislike, app.random]) {
        const r = await rect(l);
        expect(r.w).toBeGreaterThanOrEqual(43.5);
        expect(r.h).toBeGreaterThanOrEqual(43.5);
      }
    });
  }
});

test.describe('other phone heights (criteria 2, 3)', () => {
  test('360x560: whole hero through the action row visible, disc >= 168', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 560 });
    const app = await open(page, { lang: 'fa' });
    const disc = await rect(page.locator('#hero-stage'));
    expect(disc.w).toBeGreaterThanOrEqual(167);
    await expect(app.play).toBeInViewport({ ratio: 1 });
    await expect(app.random).toBeInViewport({ ratio: 1 });
    await expect(app.like).toBeInViewport({ ratio: 1 });
  });
  test('390x844: PLAY centre between 55% and 70% of the viewport height', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const app = await open(page, { lang: 'fa' });
    const r = await rect(app.play);
    const mid = (r.y + r.h / 2) / 844;
    expect(mid).toBeGreaterThanOrEqual(0.55);
    expect(mid).toBeLessThanOrEqual(0.7);
  });
  for (const [w, h] of [[1024, 768], [1440, 900]] as const) {
    test(`${w}x${h}: four suggestion rows visible (criterion 4)`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      const app = await open(page, { lang: 'en' });
      for (let i = 0; i < 4; i++) await expect(app.rows.nth(i)).toBeInViewport({ ratio: 1 });
    });
  }
});

test.describe('one document, no horizontal overflow (criteria 5, 6)', () => {
  for (const lang of LANGS) {
    for (const w of [320, 360, 390, 768, 1024, 1440]) {
      test(`${lang} @ ${w}px: no horizontal overflow`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: w < 768 ? 700 : 900 });
        await open(page, { lang });
        const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        expect(o.sw).toBeLessThanOrEqual(o.cw);
        // Also with the page scrolled to the very bottom (lists, genres, dock).
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const o2 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        expect(o2.sw).toBeLessThanOrEqual(o2.cw);
      });
    }
  }
  test('the page scrolls as the document; no inner scroll areas on home except the queue disclosure', async ({ page }) => {
    await open(page);
    const r = await page.evaluate(() => {
      const scrollable = (el: Element) => {
        const s = getComputedStyle(el);
        return /(auto|scroll)/.test(s.overflowY + s.overflowX) && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
      };
      const inner = [...document.querySelectorAll('body *')].filter(scrollable).map((e) => e.className || e.tagName);
      return { inner, docScrolls: document.documentElement.scrollHeight > window.innerHeight, bodyOverflow: getComputedStyle(document.body).overflowY };
    });
    expect(r.docScrolls).toBe(true);
    expect(r.bodyOverflow).not.toBe('hidden');
    expect(r.inner).toEqual([]);
  });
});

test.describe('open and spinning wheel adds no horizontal overflow (W10)', () => {
  for (const w of [320, 360]) {
    test(`fa @ ${w}px: idle and 500 ms into a spin`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 640 });
      const app = await open(page, { lang: 'fa' });
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await app.random.click();
      await expect(page.locator('.wheel-stage')).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);
      await app.random.click();
      await page.waitForTimeout(500);
      expect(await overflow()).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('wheel Close on a phone (W5)', () => {
  test('fa @ 360x640: a 44px chip in the lower half of the window, inside the stage', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    const app = await open(page, { lang: 'fa' });
    await app.random.click();
    await expect(page.locator('.wheel-stage')).toBeVisible();
    const close = page.locator('.hero-corner-end.is-wheel-close button');
    await expect(close).toBeVisible();
    await page.waitForTimeout(400); // past the open move
    const b = await close.boundingBox();
    const stage = await page.locator('.wheel-stage').boundingBox();
    expect(b && stage).toBeTruthy();
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
    expect((b!.y + b!.height / 2) / 640).toBeGreaterThanOrEqual(0.4);
    expect(b!.x).toBeGreaterThanOrEqual(stage!.x - 0.5);
    expect(b!.y).toBeGreaterThanOrEqual(stage!.y - 0.5);
    expect(b!.x + b!.width).toBeLessThanOrEqual(stage!.x + stage!.width + 0.5);
    expect(b!.y + b!.height).toBeLessThanOrEqual(stage!.y + stage!.height + 0.5);
    await close.click();
    await expect(page.locator('.wheel-stage')).toHaveCount(0);
  });
});

test.describe('dock (criterion 7)', () => {
  test('absent while the hero transport is on screen, present after scrolling past it, present on sub-routes', async ({ page }) => {
    const app = await open(page, { lang: 'en' });
    await expect(page.locator('.dock.is-shown')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect(page.locator('.dock.is-shown')).toHaveCount(1);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('.dock.is-shown')).toHaveCount(0);
    await page.goto('/?lang=en#/library');
    // The dock needs a current track (it is not rendered without one): start something first.
    await page.goto('/?lang=en#/');
    await app.play.click();
    await page.evaluate(() => (location.hash = '#/library'));
    await expect(page.locator('.dock.is-shown')).toHaveCount(1);
  });
});

test.describe('long messy titles never overflow (criterion 40)', () => {
  for (const lang of LANGS) {
    test(`${lang}: messy titles on hero, rows, dock; site tag neither shown nor announced`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 700 });
      // The share link cues the track; the hero (and the dock rules) are checked on the home route.
      // The track page itself prints the raw title on purpose ("Original title: …", D19).
      const app = await open(page, { lang, hash: '#/track/t01' });
      await page.evaluate(() => (location.hash = '#/'));
      await expect(app.title).toBeVisible();
      await expect(page.locator('body')).not.toContainText('MusicViral');
      await expect(page.locator('body')).not.toContainText('nicmusic');
      const h = await rect(app.title);
      expect(h.right).toBeLessThanOrEqual(361);
      const o = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
      expect(o).toBe(true);
      // Every visible text-bearing element stays inside the viewport width.
      const outside = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('h1, h2, [data-row], .dock *')]
          .filter((e) => e.offsetParent !== null)
          .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); })
          .map((e) => e.className || e.tagName));
      expect(outside).toEqual([]);
    });
  }
  test('en: the 60-character Persian title and the 110-character English title clamp without breaking the hero box', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 });
    const app = await open(page, { lang: 'en', hash: '#/track/t03' });
    await page.evaluate(() => (location.hash = '#/'));
    await expect(app.title).toBeVisible();
    const a = await rect(app.hero);
    await page.evaluate(() => (location.hash = '#/track/t04'));
    await page.evaluate(() => (location.hash = '#/'));
    await expect(app.title).toContainText('A Very Long Song');
    const b = await rect(app.hero);
    expect(Math.abs(a.h - b.h)).toBeLessThanOrEqual(1); // fixed title block: nothing below moves
  });
  test('the track page shows the original title when it differs (criterion 40)', async ({ page }) => {
    await open(page, { lang: 'en', hash: '#/track/t01', ready: false });
    // Route is the track page; GUESS: it prints t.app.originalTitle somewhere in <main>.
    await expect(page.getByText(/^Original title:/)).toContainText('MusicViral.ir');
  });
});
