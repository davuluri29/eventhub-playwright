import 'dotenv/config';
import { test, expect, APIRequestContext } from '@playwright/test';
import { ApiBooking, ApiEvent } from './support/types';
import { API, money, requireEnv, valueOf } from './support/helpers';

const QUANTITY = 2;
const CUSTOMER = { customerName: 'Test User', customerEmail: 'test.user@example.com', customerPhone: '9999999999' };

// Looks a booking up by its reference. Tries a few URLs and keeps the first one that returns it.
async function lookupByReference(
  api: APIRequestContext,
  ref: string
): Promise<{ booking: ApiBooking | undefined; via: string }> {
  const candidates = [
    `bookings/ref/${ref}`,
    `bookings/reference/${ref}`,
    `bookings?ref=${ref}`,
    `bookings?bookingRef=${ref}`,
    'bookings?page=1&limit=100',
  ];
  for (const path of candidates) {
    const res = await api.get(path, { maxRetries: 3 });
    if (!res.ok()) continue;
    const body = (await res.json().catch(() => ({}))) as { data?: ApiBooking | ApiBooking[] };
    const items = Array.isArray(body.data) ? body.data : body.data ? [body.data] : [];
    const booking = items.find((b) => b.bookingRef === ref);
    if (booking) return { booking, via: path };
  }
  return { booking: undefined, via: 'not found' };
}

test('API booking shows in the UI, then is cancelled', async ({ page, playwright }) => {
  test.setTimeout(60_000); // an API plus UI flow needs more than the 30 s default

  // 1. API session: log in, keep the token
  const loginApi = await playwright.request.newContext({ baseURL: API });
  const loginRes = await loginApi.post('auth/login', {
    data: { email: requireEnv('EH_EMAIL'), password: requireEnv('EH_PASSWORD') },
  });
  expect(loginRes.ok()).toBeTruthy();
  const token = ((await loginRes.json()) as { token: string }).token;
  expect(token).toBeTruthy();
  await loginApi.dispose();

  const api = await playwright.request.newContext({
    baseURL: API,
    extraHTTPHeaders: { Authorization: `Bearer ${token}` },
  });

  let booking: ApiBooking | undefined;
  let cancelled = false;

  try {
    // 2. Pick a live event at run time: the one with the most free seats (at least 2)
    const eventsRes = await api.get('events?limit=50');
    expect(eventsRes.ok()).toBeTruthy();
    const events = ((await eventsRes.json()) as { data: ApiEvent[] }).data;
    const event = events
      .filter((e) => e.availableSeats >= 2)
      .sort((a, b) => b.availableSeats - a.availableSeats)[0];
    if (!event) throw new Error('No event with at least 2 available seats');

    const chosen = {
      id: event.id,
      title: event.title,
      category: event.category,
      city: event.city,
      price: Number(event.price),
    };
    const expectedTotal = chosen.price * QUANTITY;
    console.log('Chosen event:', chosen.id, chosen.title, chosen.price);

    // 3. Create the booking for quantity 2
    const createRes = await api.post('bookings', {
      data: { eventId: chosen.id, quantity: QUANTITY, ...CUSTOMER },
    });
    expect(createRes.status()).toBe(201);
    booking = ((await createRes.json()) as { data: ApiBooking }).data;

    // 4. Id and reference come back, and the numbers are right
    expect(booking.id).toBeTruthy();
    expect(booking.bookingRef).toMatch(/^[A-Z]-[A-Z0-9]{6}$/);
    expect(booking.quantity).toBe(QUANTITY);
    expect(Number(booking.totalPrice)).toBe(expectedTotal);
    const stored = booking;

    // 5. Look it up again by reference; it must agree with the create reply
    const found = await lookupByReference(api, stored.bookingRef);
    console.log('Lookup by reference worked via:', found.via);
    expect(found.booking, 'booking found by reference').toBeDefined();
    expect(found.booking!.id).toBe(stored.id);
    expect(found.booking!.bookingRef).toBe(stored.bookingRef);
    expect(found.booking!.quantity).toBe(stored.quantity);
    expect(Number(found.booking!.totalPrice)).toBe(Number(stored.totalPrice));

    // 6. Seed the browser with the token BEFORE the first navigation
    await page.context().addInitScript((t) => localStorage.setItem('eventhub_token', t), token);
    await page.goto('/');
    await page.getByTestId('nav-bookings').click();
    await expect(page.getByRole('heading', { name: 'My Bookings' })).toBeVisible();

    // 7. Find the card by reference and check it
    const card = page.getByTestId('booking-card').filter({ hasText: stored.bookingRef });
    await expect(card).toHaveCount(1);
    await expect(card.getByRole('heading')).toHaveText(chosen.title);
    await expect(card).toContainText(`${QUANTITY} tickets`);
    await expect(card.getByText(money(expectedTotal), { exact: true })).toBeVisible();

    // 8. Detail page matches the stored API data
    await card.getByText('View Details').click();
    await expect(page).toHaveURL(new RegExp(`/bookings/${stored.id}$`));
    await expect(page.getByText(stored.bookingRef, { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(chosen.title);
    await expect(page.getByRole('main')).toContainText(chosen.city);
    await expect(page.getByRole('main')).toContainText(chosen.category);
    await expect(valueOf(page, 'Tickets')).toHaveText(String(QUANTITY));
    await expect(valueOf(page, 'Total Paid')).toHaveText(money(expectedTotal));
    await expect(page.getByText(stored.customerEmail)).toBeVisible();

    // 9. Cancel through the API with the stored id
    const deleteRes = await api.delete(`bookings/${stored.id}`, { maxRetries: 3 });
    expect(deleteRes.ok()).toBeTruthy();
    expect(((await deleteRes.json()) as { success: boolean }).success).toBe(true);
    cancelled = true;

    // 10. Look it up again: it must be gone (or clearly cancelled)
    const after = await lookupByReference(api, stored.bookingRef);
    console.log('After cancel, lookup says:', after.via, after.booking?.status);
    if (after.booking) expect(after.booking.status).toBe('cancelled');

          // 11. My Bookings no longer shows the reference.
    // A fresh page load always asks the server for the list, so we wait for that reply.
    const [listResponse] = await Promise.all([
      page.waitForResponse((r) => /\/api\/bookings\?/.test(r.url()) && r.request().method() === 'GET'),
      page.goto('/bookings'),
    ]);
    expect(listResponse.ok()).toBeTruthy();
    const listed = ((await listResponse.json()) as { data: ApiBooking[] }).data;
    expect(listed.map((b) => b.bookingRef)).not.toContain(stored.bookingRef);
    await expect(page.getByRole('heading', { name: 'My Bookings' })).toBeVisible();
    await expect(page.getByTestId('booking-card').filter({ hasText: stored.bookingRef })).toHaveCount(0);
  
  } finally {
    // safety net: do not leave a booking behind if the test failed midway
    if (booking && !cancelled) await api.delete(`bookings/${booking.id}`, { maxRetries: 3 }).catch(() => {});
    // 12. Dispose the API session
    await api.dispose();
  }
});