import { test, expect, Page } from '@playwright/test';

type Booking = Record<string, any>;

function valueOf(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=following-sibling::*[1]');
}

const PATCH = { bookingRef: 'PATCH-0001', title: 'Patched Event Title', quantity: 3, totalPrice: '3300' };
const money = (n: string | number) => `$${Number(n).toLocaleString('en-US')}`;

// changes only these four things; id, email and everything else stay as the server sent them
function applyPatch(b: Booking): Booking {
  return {
    ...b,
    bookingRef: PATCH.bookingRef,
    quantity: PATCH.quantity,
    totalPrice: PATCH.totalPrice,
    event: { ...b.event, title: PATCH.title },
  };
}

async function installBookingPatches(page: Page) {
  const state: { original?: Booking; patched?: Booking } = {};

  // LIST: let the real request go out, then change exactly one record in the reply
  await page.route(/\/api\/bookings(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    const list: Booking[] = body.data;

    // first time: patch the first record; later requests: patch the SAME booking id
    const index = state.original ? list.findIndex((b) => b.id === state.original!.id) : 0;
    if (index >= 0 && list[index]) {
      state.original ??= list[index];
      state.patched = applyPatch(list[index]);
      list[index] = state.patched;
    }
    await route.fulfill({ response, json: body });
  });

  // DETAIL: same patch, only for the patched booking id
  await page.route(/\/api\/bookings\/(\d+)$/, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const id = Number(route.request().url().split('/').pop());
    if (!state.patched || id !== state.patched.id) return route.continue();

    const response = await route.fetch();
    const body = await response.json();
    body.data = applyPatch(body.data);
    await route.fulfill({ response, json: body });
  });

  return state;
}

test('one booking is patched in transit', async ({ page }) => {
  const userEmail = process.env.EH_EMAIL;
  const userPassword = process.env.EH_PASSWORD;
  if (!userEmail || !userPassword) throw new Error('Set EH_EMAIL and EH_PASSWORD in .env');

  // 1. Sign in
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(userEmail);
  await page.getByRole('textbox', { name: 'Password' }).fill(userPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByTestId('nav-bookings')).toBeVisible();

  // 2. Install the patches BEFORE opening My Bookings
  const state = await installBookingPatches(page);

  // 3. Open My Bookings
  await page.getByTestId('nav-bookings').click();
  await expect(page.getByRole('heading', { name: 'My Bookings' })).toBeVisible();
  const cards = page.getByTestId('booking-card');
  await expect(cards.first()).toBeVisible();

  if (!state.patched || !state.original) throw new Error('No booking was patched. Create a booking first.');
  const patched = state.patched;

  // 4. Find the patched card by its reference only
  const patchedCard = cards.filter({ hasText: PATCH.bookingRef });
  await expect(patchedCard).toHaveCount(1);
  await expect(patchedCard.getByRole('heading')).toHaveText(PATCH.title);
  await expect(patchedCard).toContainText(`${PATCH.quantity} tickets`);
  await expect(patchedCard.getByText(money(PATCH.totalPrice), { exact: true })).toBeVisible();

  // 5. Other cards are still live and different
  const otherCards = cards.filter({ hasNotText: PATCH.bookingRef });
  await expect(otherCards.first()).toBeVisible();
  await expect(otherCards.first()).not.toContainText(PATCH.title);
  await expect(cards.filter({ hasText: PATCH.title })).toHaveCount(1);

    // 6. Open the detail page of the patched booking
  await patchedCard.getByText('View Details').click();
  await expect(page).toHaveURL(new RegExp(`/bookings/${patched.id}$`));

  // 7. Detail page shows the patched values
  await expect(page.getByText(PATCH.bookingRef, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PATCH.title);
  await expect(valueOf(page, 'Tickets')).toHaveText(String(PATCH.quantity));
  const detailTotal = valueOf(page, 'Total Paid');
  await expect(detailTotal).toHaveText(money(PATCH.totalPrice));
  const detailTotalText = (await detailTotal.textContent())!.trim();

  // 8. Things we did NOT patch stay as the server sent them
  await expect(page.getByText(state.original.customerEmail)).toBeVisible();

  // 9. Go back to My Bookings and compare with the detail page
  await page.getByTestId('nav-bookings').click();
  await expect(page.getByRole('heading', { name: 'My Bookings' })).toBeVisible();
  const sameCard = page.getByTestId('booking-card').filter({ hasText: PATCH.bookingRef });
  await expect(sameCard).toHaveCount(1);
  await expect(sameCard).toContainText(detailTotalText);
  await expect(sameCard).toContainText(`${PATCH.quantity} tickets`);
});