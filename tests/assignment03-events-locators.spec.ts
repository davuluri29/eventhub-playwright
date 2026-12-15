import { test, expect } from '@playwright/test';
import { login } from './support/helpers';
import { EventsPage } from './pages/EventsPage';

test('filter events, open the matching card and compare the list', async ({ page }) => {
  const events = new EventsPage(page);

  // 1. Sign in and open Events
  await login(page);
  await page.getByText(/Browse Events/).first().click();
  await events.expectLoaded();

  // 2. Filter
  await events.filter('World', 'Conference', 'Hyderabad');

  // 3. Narrow to one card
  await expect(events.cards.first()).toBeVisible();
  const card = events.cardFor('World Tech Summit');
  await expect(card).toHaveCount(1);

  // 4. Capture details from inside that card
  const info = await events.readCard(card);
  expect(info.title).toBe('World Tech Summit');
  expect(info.price).toContain('$');
  expect(info.seats).toBeGreaterThan(0);

  // 5. Open the detail page from the same card
  await events.bookEvent(info.title);
  await expect(page).toHaveURL(/\/events\//);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(info.title);
  await expect(page.getByText(info.price).first()).toBeVisible();

  // 6. Back to the list and clear filters
  await events.open();
  await events.clearFilters();
  await expect(events.cards.nth(2)).toBeVisible();

  // 7. Compare first, second and last titles
  const firstTitle = await events.titleOf(events.cards.first());
  const secondTitle = await events.titleOf(events.cards.nth(1));
  const lastTitle = await events.titleOf(events.cards.last());

  expect(firstTitle).not.toBe('');
  expect(secondTitle).not.toBe('');
  expect(lastTitle).not.toBe('');
  expect(firstTitle).not.toBe(lastTitle);
});