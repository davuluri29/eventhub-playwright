import { expect, Locator, Page } from '@playwright/test';
import { ApiBooking } from './types';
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
export const API = 'https://api.eventhub.rahulshettyacademy.com/api/';

// cancels a booking through the API, using the token the app already saved after login
export async function cancelBookingByReference(page: Page, reference: string): Promise<void> {
  const token = await page.evaluate(() => localStorage.getItem('eventhub_token'));
  if (!token) throw new Error('Not signed in: no eventhub_token in localStorage');
  const headers = { Authorization: `Bearer ${token}` };

  const lookup = await page.request.get(`${API}bookings/ref/${reference}`, { headers });
  expect(lookup.ok(), `lookup of ${reference}`).toBeTruthy();
  const raw = (await lookup.json()).data as ApiBooking | ApiBooking[];
  const booking = Array.isArray(raw) ? raw.find((b) => b.bookingRef === reference) : raw;
  if (!booking) throw new Error(`Booking ${reference} not found`);

  const res = await page.request.delete(`${API}bookings/${booking.id}`, { headers });
  expect(res.ok(), `cancel of ${reference}`).toBeTruthy();
}