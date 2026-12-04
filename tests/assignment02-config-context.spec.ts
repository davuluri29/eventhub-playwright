import { test, expect } from '@playwright/test';

/*
 * page fixture    : one ready-to-use page that Playwright creates and closes for each test.
 * browser context : a separate session container with its own cookies and storage.
 * A fresh context starts with isolated state, so nothing typed or stored elsewhere appears in it.
 */

test.describe('Assignment 2: config, page fixture and browser context', () => {
  test('login page smoke check using baseURL', async ({ page }) => {
    await page.goto('/login');

    await expect(page).toHaveTitle(/EventHub/);
    await expect(page.getByPlaceholder('you@email.com')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  });

  test('typed email does not leak into a fresh context', async ({ page, browser }) => {
    // Built-in page fixture
    await page.goto('/login');
    const email = page.getByPlaceholder('you@email.com');
    await email.fill('beginner@sample.com');
    await expect(email).toHaveValue('beginner@sample.com');

    // Manually created, isolated context
    const context = await browser.newContext();
    const newPage = await context.newPage();
    await newPage.goto('https://eventhub.rahulshettyacademy.com/login');

    await expect(newPage.getByRole('heading', { name: 'Sign in to EventHub' })).toBeVisible();
    await expect(newPage.getByPlaceholder('you@email.com')).toHaveValue('');

    // We created this context, so we close it
    await context.close();
  });
});
