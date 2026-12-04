import { test, expect } from '@playwright/test';

/*
 * playwright       : the core library. Gives the browser automation API (browser, context, page).
 *                    You launch and close the browser yourself; no test runner or expect().
 * @playwright/test : the test runner built on top of the core. Adds test(), expect() with
 *                    auto-retry, fixtures such as { page }, config, parallel runs and reports.
 */

test.describe('EventHub login page', () => {
  test.beforeEach(async ({ page }) => {
    // goto() waits for the page "load" event; baseURL comes from playwright.config.ts
    await page.goto('/login');
  });

  test('shows the heading, email field and Sign In button', async ({ page }) => {
    // These assertions retry until they pass or time out, so no hard-coded sleeps are needed
    await expect(page.getByRole('heading', { name: 'Sign in to EventHub' })).toBeVisible();
    await expect(page.getByPlaceholder('you@email.com')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('shows the password field on the /login URL', async ({ page }) => {
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Sign in to EventHub' })).toBeVisible();
  });
});
