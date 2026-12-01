import { defineConfig, devices } from '@playwright/test';

/**
 * Behaviour tests (npm run test:e2e): what the long page and the app pages do.
 * They run against a fresh production build on 127.0.0.1, built without the
 * Supabase settings (even when .env.local has them), so there are no accounts:
 * nothing touches anyone's account, Train, Week and You open without signing
 * in (as they do in local development without keys), and the sign-in reminders
 * stay hidden. The sign-in gates themselves are tested in src/proxy.test.ts,
 * the reminders' rules in src/lib/app/nudges.test.ts.
 */
const PORT = 3100;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  // Each test loads the full protocol page; more at once than this makes laptops slow and tests flaky.
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    // The offline service worker (public/sw.js) stays out of the way, except in e2e/pwa.spec.ts.
    serviceWorkers: 'block',
    // The default, original look (Playwright otherwise says the phone is in light mode); e2e/theme.spec.ts tries light.
    colorScheme: 'dark',
  },
  // (Until the switch-over on 25 Nov 2026 a second project ran these against
  // the rebuilt core at /preview, while "/" still ran the old script.)
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    // Set but empty: Next.js then ignores the values in .env.local (accounts off).
    // The form demos waiting for their cues to be checked show too (e2e/form-demo.spec.ts).
    env: { NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '', NEXT_PUBLIC_FORM_DEMO_DRAFTS: '1' },
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
