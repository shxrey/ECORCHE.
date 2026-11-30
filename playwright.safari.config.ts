import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * The same behaviour tests in Safari's engine (npm run test:e2e:safari), for
 * the iPhones most lifters use. Needs Playwright's WebKit once:
 * `npx playwright install webkit`. Same server and settings as
 * playwright.config.ts (no accounts); fewer tests at once, as WebKit is
 * heavier on Windows.
 *
 * One retry: in Playwright's Windows build of WebKit the long page's smooth
 * scrolls (a tracker day card, a phone-menu link) now and then never start
 * (2 runs in 10, 30 Nov 2026; never in Chrome). Windows WebKit isn't the
 * iPhone's Safari, so check those two on a real iPhone before relying on it.
 * Swipes are skipped: WebKit on a computer can't fake touch events.
 */
export default defineConfig({
  ...base,
  workers: process.env.CI ? 1 : 2,
  retries: 1,
  projects: [{ name: 'safari', use: { ...devices['Desktop Safari'] } }],
});
