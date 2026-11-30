import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * The same behaviour tests in Safari's engine (npm run test:e2e:safari), for
 * the iPhones most lifters use. Needs Playwright's WebKit once:
 * `npx playwright install webkit`. Same server and settings as
 * playwright.config.ts (no accounts); fewer tests at once, as WebKit is
 * heavier on Windows.
 *
 * "Reduce motion" on: now and then WebKit dropped a long-page smooth scroll
 * (a tracker day card, a phone-menu link). Traced on 30 Nov 2026: Playwright
 * scrolls an element into view before clicking it, the page's CSS
 * (html { scroll-behavior: smooth }) makes that scroll smooth too, and when
 * the app's own smooth scroll starts while it's still running, WebKit keeps
 * the first one. Alone, neither ever missed (0 in 24 runs), so it's this
 * harness, not the site. With reduced motion every scroll is instant (the
 * site respects the setting), so they can't overlap; Chrome's run still
 * covers the smooth ones. One retry as a safety net for Windows WebKit.
 * Swipes are skipped: WebKit on a computer can't fake touch events.
 */
export default defineConfig({
  ...base,
  workers: process.env.CI ? 1 : 2,
  retries: 1,
  projects: [{ name: 'safari', use: { ...devices['Desktop Safari'], reducedMotion: 'reduce' } }],
});
