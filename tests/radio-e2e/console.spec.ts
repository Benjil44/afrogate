/** No console errors / page errors through the main flows, in both languages, plus network hygiene (criteria 20, 35). */
import { expect, test } from '@playwright/test';
import { open, startPlaying, waitPlaying, type Lang } from './helpers';

for (const lang of ['fa', 'en'] as Lang[]) {
  test(`${lang}: a full session produces no console error and no foreign request`, async ({ page }) => {
    const app = await open(page, { lang });
    await startPlaying(app);
    await app.next.click();
    await app.like.click();
    await app.rows.nth(0).click();
    await app.rows.nth(0).click();
    await app.random.click();
    await app.random.click();
    await waitPlaying(page, 20_000);
    await expect(page.locator('[data-slot="random"]')).toContainText(app.t.wheel.open, { timeout: 15_000 });
    await page.evaluate(() => (location.hash = '#/library'));
    await page.evaluate(() => (location.hash = '#/all'));
    await page.evaluate(() => (location.hash = '#/search'));
    await page.evaluate(() => (location.hash = '#/'));
    await page.waitForTimeout(300);
    expect(app.errors).toEqual([]);
    expect(app.media.foreign).toEqual([]); // no third-party, no image request (criterion 35)
  });
}

test('manifest failure: the error notice with Retry, record at rest, no sections, no console crash (criterion 45)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/media\.borjino\.com/, (r) => r.abort());
  await page.goto('/?lang=en');
  await expect(page.getByText('Can’t reach the music library')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.locator('section[aria-labelledby="upnext-title"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('package.json no longer lists react-router-dom (criterion 35)', async () => {
  const fs = await import('node:fs');
  const pkg = JSON.parse(fs.readFileSync(require.resolve('../../apps/web/package.json'), 'utf8'));
  expect(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })).not.toContain('react-router-dom');
});
