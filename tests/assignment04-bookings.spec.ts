
import { test, expect, Page } from '@playwright/test';

const customer = { name: 'Test User', email: 'test.user@example.com', phone: '9999999999' };
type Booking = { title: string; reference: string; tickets: string; total: string; email: string };
// reads the value shown next to a label on the confirmation panel
function valueOf(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=following-sibling::*[1]');
}
async function checkDetails(page: Page, booking: Booking, other: Booking) {
  const card = page.getByTestId('booking-card').filter({ hasText: booking.reference });
  await card.getByRole('button', { name: 'View Details' }).click();

  await expect(page).toHaveURL(/\/bookings\/\d+$/);
  await expect(page.getByText(booking.reference, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(booking.title);
  await expect(page.getByText(booking.email, { exact: true })).toBeVisible();
  await expect(valueOf(page, 'Tickets')).toHaveText(booking.tickets);
  await expect(valueOf(page, 'Total Paid')).toHaveText(booking.total);

  // No mix-up: the other booking's reference must not appear on this page
  await expect(page.getByRole('main')).not.toContainText(other.reference);
}
async function createBooking(
  page: Page, search: string, category: string, city: string, eventName: string, quantity: number
) {
  await page.getByTestId('nav-events').click();
  await page.getByPlaceholder(/Search events/).fill(search);
  await page.getByRole('combobox').first().selectOption(category);
  await page.getByRole('combobox').nth(1).selectOption(city);

  const card = page.getByTestId('event-card').filter({ hasText: eventName });
  await expect(card).toHaveCount(1);
  await card.getByTestId('book-now-btn').click();

  for (let i = 1; i < quantity; i++) {
    await page.getByRole('button', { name: '+' }).click();
  }
  await page.getByRole('textbox', { name: 'Full Name*' }).fill(customer.name);
  await page.getByTestId('customer-email').fill(customer.email);
  await page.getByRole('textbox', { name: 'Phone Number*' }).fill(customer.phone);
  await page.getByRole('button', { name: 'Confirm Booking' }).click();
  await expect(page.getByText(/Booking Confirmed/)).toBeVisible();

  return {
    title: (await page.getByRole('heading', { level: 1 }).innerText()).trim(),
    reference: (await valueOf(page, 'Booking Ref').innerText()).trim(),
    tickets: (await valueOf(page, 'Tickets').innerText()).trim(),
    total: (await valueOf(page, 'Total').innerText()).trim(),
    email: customer.email,
  };
}

test('two bookings are reconciled by booking reference', async ({ page }) => {
  const userEmail = process.env.EH_EMAIL;
  const userPassword = process.env.EH_PASSWORD;
  if (!userEmail || !userPassword) throw new Error('Set EH_EMAIL and EH_PASSWORD in .env');

  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(userEmail);
  await page.getByRole('textbox', { name: 'Password' }).fill(userPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/login/);

  const first = await createBooking(page, 'World', 'Conference', 'Hyderabad', 'World Tech Summit', 1);
  expect(first.title).toBe('World Tech Summit');
  expect(first.reference).not.toBe('');
  expect(first.tickets).toBe('1');

  const second = await createBooking(page, 'Dilli', 'Festival', 'Delhi', 'Dilli Diwali Mela', 2);
  expect(second.reference).not.toBe(first.reference);
  expect(second.title).not.toBe(first.title);
  expect(second.tickets).toBe('2');

//  console.log(first, second);
  await page.getByTestId('nav-bookings').click();
 // await page.pause(); // temporary
   // Check each card, found by booking reference only
  for (const booking of [first, second]) {
    const card = page.getByTestId('booking-card').filter({ hasText: booking.reference });
    const ticketText = booking.tickets === '1' ? '1 ticket' : `${booking.tickets} tickets`;

    await expect(card).toHaveCount(1);
    await expect(card.getByText('confirmed', { exact: true })).toBeVisible();
    await expect(card.getByRole('heading')).toHaveText(booking.title);
    await expect(card).toContainText(ticketText);
    await expect(card.getByText(booking.total, { exact: true })).toBeVisible();
  }
  // First booking detail
  await checkDetails(page, first, second);
// Second booking detail
  await page.getByTestId('nav-bookings').click();
  await checkDetails(page, second, first);

  // No mix-up: the first reference must not be on the second booking's page
  await expect(page.getByText(first.reference)).toHaveCount(0);
 
});