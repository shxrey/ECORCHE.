import { expect, test, type Request } from '@playwright/test';

/*
 * The "Sign in" link in the login email (/auth/confirm). Opening it only
 * shows a button, so the link scanners university and Microsoft mail run
 * can't use the one-time link up; pressing the button posts the token to
 * /auth/confirm/verify. The e2e build has no accounts, so the press lands
 * on the sign-in page; what Supabase is asked, and when, is tested with a
 * stand-in Supabase in src/app/auth/confirm/confirm.test.ts.
 */
test.describe('the emailed sign-in link', () => {
  test('opening it shows a Sign in button and sends nothing; pressing it posts the token', async ({ page }) => {
    const posts: Request[] = [];
    page.on('request', (r) => {
      if (r.method() !== 'GET') posts.push(r);
    });
    await page.goto('/auth/confirm?token_hash=abc123&type=email&next=%2Fweek');
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page).toHaveURL(/\/auth\/confirm\?token_hash=abc123&type=email&next=%2Fweek$/);
    expect(posts.map((r) => r.url())).toEqual([]);

    const [sent] = await Promise.all([
      page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/auth/confirm/verify'),
      page.getByRole('button', { name: 'Sign in' }).click(),
    ]);
    expect(Object.fromEntries(new URLSearchParams(sent.postData() ?? ''))).toEqual({ token_hash: 'abc123', type: 'email', next: '/week' });
    await expect(page).toHaveURL(/\/login$/);
  });

  test('a link without its token goes to the sign-in page, marked as failed', async ({ page }) => {
    await page.goto('/auth/confirm?type=email');
    await expect(page).toHaveURL(/\/login\?error=link$/);
  });

  test("the link's address, token and all, is never sent to the visit counter", async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('script[src*="/_vercel/insights"]')).toHaveCount(1);
    await page.goto('/auth/confirm?token_hash=abc123&type=email');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('script[src*="/_vercel/insights"]')).toHaveCount(0);
  });
});
