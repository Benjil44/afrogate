import { defineConfig } from '@playwright/test';
import path from 'node:path';

/**
 * Radio v0.139 acceptance tests. Self-contained: reuses @playwright/test from the repo root node_modules
 * and the installed Google Chrome (no browser download). The app is served by `vite preview` of apps/web
 * on 127.0.0.1:4200; build it first (README) or set RADIO_E2E_BUILD=1 to build before previewing.
 * The media host is faked with page.route (see helpers.ts), so no env var is needed at build time.
 */
const repoRoot = path.resolve(__dirname, '../..');
const build = process.env.RADIO_E2E_BUILD === '1';

export default defineConfig({
  testDir: '.',
  testMatch: /.*\.spec\.ts/,
  globalSetup: './global-setup.ts',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: path.join(__dirname, 'report') }]],
  outputDir: path.join(__dirname, 'results'),
  use: {
    baseURL: 'http://127.0.0.1:4200',
    channel: 'chrome', // installed Chrome; set RADIO_E2E_CHANNEL= to use Playwright's bundled chromium instead
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: build
      ? 'npm --workspace @afrows/web run build && npm --workspace @afrows/web run preview'
      : 'npm --workspace @afrows/web run preview',
    cwd: repoRoot,
    url: 'http://127.0.0.1:4200',
    reuseExistingServer: true,
    timeout: build ? 240_000 : 60_000,
  },
});
