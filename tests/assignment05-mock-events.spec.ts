import { test, expect, Page, Route } from '@playwright/test';

type MockEvent = {
  id: number; title: string; description: string; category: string; venue: string;
  city: string; eventDate: string; price: string; totalSeats: number; availableSeats: number;
  imageUrl: string; isStatic: boolean; userId: null; createdAt: string; updatedAt: string;
};
// reads the value shown next to a label
function valueOf(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=following-sibling::*[1]');
}
function makeEvent(
  id: number, title: string, category: string, city: string, venue: string,
  price: string, totalSeats: number, availableSeats: number
): MockEvent {
  return {
    id, title, description: `${title} - mock event for testing`, category, venue, city,
    eventDate: '2026-12-20T10:00:00.000Z', price, totalSeats, availableSeats,
    imageUrl: '', isStatic: false, userId: null,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

const mockEvents: MockEvent[] = [
  makeEvent(901, 'Hyderabad Tech Conference', 'Conference', 'Hyderabad', 'HITEC City Convention Centre', '1200', 500, 150),
  makeEvent(902, 'Delhi Lights Festival', 'Festival', 'Delhi', 'Pragati Maidan', '450', 2000, 80),
  makeEvent(903, 'Mumbai Rock Night', 'Concert', 'Mumbai', 'NSCI Dome, Worli', '2200', 3000, 300),
  makeEvent(904, 'Bangalore Automation Workshop', 'Workshop', 'Bangalore', 'Indiranagar Tech Hub', '800', 60, 25),
];

// The API is on another address, so the browser needs these headers to accept our reply
function corsHeaders(route: Route) {
  const h = route.request().headers();
  return {
    'access-control-allow-origin': h['origin'] ?? '*',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': h['access-control-request-headers'] ?? '*',
    'access-control-allow-methods': 'GET, OPTIONS',
  };
}

async function installMocks(page: Page) {
  // List: .../api/events?search=...&city=...
  await page.route(/\/api\/events(\?.*)?$/, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: corsHeaders(route) });
    }
    const params = new URL(route.request().url()).searchParams;
    const search = (params.get('search') ?? '').toLowerCase();
    const category = params.get('category');
    const city = params.get('city');

    const data = mockEvents.filter((e) =>
      (!search || e.title.toLowerCase().includes(search)) &&
      (!category || e.category === category) &&
      (!city || e.city === city)
    );
    await route.fulfill({
      status: 200,
      headers: corsHeaders(route),
      contentType: 'application/json',
      body: JSON.stringify({
        success: true, data,
        pagination: { total: data.length, page: 1, limit: 12, totalPages: data.length ? 1 : 0 },
      }),
    });
  });

  // Detail: .../api/events/901
  await page.route(/\/api\/events\/(\d+)$/, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: corsHeaders(route) });
    }
    const id = Number(route.request().url().split('/').pop());
    const event = mockEvents.find((e) => e.id === id);
    await route.fulfill({
      status: event ? 200 : 404,
      headers: corsHeaders(route),
      contentType: 'application/json',
      body: JSON.stringify(event ? { success: true, data: event } : { success: false, error: 'Not found' }),
    });
  });
}

test('only mocked events are shown', async ({ page }) => {
  const userEmail = process.env.EH_EMAIL;
  const userPassword = process.env.EH_PASSWORD;
  if (!userEmail || !userPassword) throw new Error('Set EH_EMAIL and EH_PASSWORD in .env');

  // 1. Sign in
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(userEmail);
  await page.getByRole('textbox', { name: 'Password' }).fill(userPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/login/);

  // 2. Install the mocks BEFORE opening Events
  await installMocks(page);

  // 3. Open Events and check only our four events appear
  await page.getByText(/Browse Events/).first().click();
  await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();

  const cards = page.getByTestId('event-card');
  await expect(cards).toHaveCount(4);
  for (const e of mockEvents) {
    await expect(cards.filter({ hasText: e.title })).toHaveCount(1);
  }
  await expect(page.getByText('World Tech Summit')).toHaveCount(0);

    // 4. Each card shows its own price, seats and event id
  for (const e of mockEvents) {
    const card = cards.filter({ hasText: e.title });
    const priceText = `$${Number(e.price).toLocaleString('en-US')}`;

    await expect(card).toContainText(priceText);
    await expect(card.getByText(/seat/i).first()).toContainText(String(e.availableSeats));
    await expect(card.getByTestId('book-now-btn')).toHaveAttribute('href', `/events/${e.id}`);
    await expect(card.getByRole('link', { name: e.title })).toHaveAttribute('href', `/events/${e.id}`);
  }
      // 5. Filter until exactly one card remains
  await page.getByPlaceholder(/Search events/).fill('Hyderabad');
  await expect(page).toHaveURL(/search=Hyderabad/);     // ← add this line: wait for the search to apply
  await page.getByRole('combobox').first().selectOption('Conference');
  await page.getByRole('combobox').nth(1).selectOption('Hyderabad');
  await expect(cards).toHaveCount(1);

  // 6. Store the mock record that matches the remaining card
  const shownTitle = (await cards.first().getByRole('heading').innerText()).trim();
  const chosen = mockEvents.find((e) => e.title === shownTitle);
  if (!chosen) throw new Error(`"${shownTitle}" is not in the mock data`);
  expect(chosen.category).toBe('Conference');
  expect(chosen.city).toBe('Hyderabad');

  // 7. Open Book Now from that card and check the detail page against the record
  await cards.first().getByTestId('book-now-btn').click();
  await expect(page).toHaveURL(new RegExp(`/events/${chosen.id}$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(chosen.title);
  await expect(page.getByText(`$${Number(chosen.price).toLocaleString('en-US')}`).first()).toBeVisible();
  await expect(page.getByText(chosen.venue).first()).toBeVisible();
  await expect(page.getByText(chosen.city).first()).toBeVisible();
  await expect(page.getByText(/seat/i).first()).toContainText(String(chosen.availableSeats));

   // 8. Quantity starts at 1, and the total follows the mock price
  const unitPrice = Number(chosen.price);
  const money = (n: number) => `$${n.toLocaleString('en-US')}`;
  const quantity = page.locator('#ticket-count');
  const total = valueOf(page, 'Total');

  await expect(quantity).toHaveText('1');
  await expect(total).toHaveText(money(unitPrice));

  await page.getByRole('button', { name: '+' }).click();
  await expect(quantity).toHaveText('2');
  await expect(total).toHaveText(money(unitPrice * 2));
});

