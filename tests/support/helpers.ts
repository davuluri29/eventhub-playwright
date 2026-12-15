import { expect, Locator, Page } from '@playwright/test';

export function requireEnv(name: 'EH_EMAIL' | 'EH_PASSWORD'): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} in .env`);
  return value;
}

// the value that sits next to a label on the page, for example Tickets -> 3
export function valueOf(page: Page, label: string): Locator {
  return page.getByText(label, { exact: true }).locator('xpath=following-sibling::*[1]');
}

export const money = (n: number | string): string => `$${Number(n).toLocaleString('en-US')}`;

export async function login(page: Page): Promise<void> {
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(requireEnv('EH_EMAIL'));
  await page.getByRole('textbox', { name: 'Password' }).fill(requireEnv('EH_PASSWORD'));
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByTestId('nav-bookings')).toBeVisible();
}