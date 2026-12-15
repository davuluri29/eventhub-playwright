import { test, expect, Page } from '@playwright/test';
import { BookingRecord, Customer } from './support/types';
import { EventsPage } from './pages/EventsPage';
import { BookingFormPage } from './pages/BookingFormPage';
import { BookingsPage } from './pages/BookingsPage';
import { login, cancelBookingByReference } from './support/helpers';
const customer: Customer = { name: 'Test User', email: 'test.user@example.com', phone: '9999999999' };
const created: string[] = [];

async function createBooking(
  page: Page, search: string, category: string, city: string, eventName: string, quantity: number
): Promise<BookingRecord> {
  const events = new EventsPage(page);
  const form = new BookingFormPage(page);

  await events.open();
  await events.filter(search, category, city);
  await events.bookEvent(eventName);

  await form.setQuantity(quantity);
  await form.fillCustomer(customer);
   const booking = await form.confirm(customer);
  created.push(booking.reference);
  return booking;
}
// runs after every test, even a failed one, so no seats are left taken
test.afterEach(async ({ page }) => {
  for (const reference of created.splice(0)) {
    await cancelBookingByReference(page, reference);
  }
});

test('two bookings are reconciled by booking reference', async ({ page }) => {
  const bookings = new BookingsPage(page);

  await login(page);

  const first = await createBooking(page, 'World', 'Conference', 'Hyderabad', 'World Tech Summit', 1);
  expect(first.title).toBe('World Tech Summit');
  expect(first.reference).not.toBe('');
  expect(first.tickets).toBe('1');

  const second = await createBooking(page, 'Dilli', 'Festival', 'Delhi', 'Dilli Diwali Mela', 2);
  expect(second.reference).not.toBe(first.reference);
  expect(second.title).not.toBe(first.title);
  expect(second.tickets).toBe('2');

  console.log(first, second);
  await bookings.open();

  for (const booking of [first, second]) {
    await bookings.expectCard(booking);
  }

  await bookings.openDetails(first.reference);
  await bookings.expectDetails(first, second);

  await bookings.open();
  await bookings.openDetails(second.reference);
  await bookings.expectDetails(second, first);
});