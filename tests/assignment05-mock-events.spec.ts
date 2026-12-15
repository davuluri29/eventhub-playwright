import { test, expect } from '@playwright/test';
import { login, money, valueOf } from './support/helpers';
import { installEventMocks, mockEvents } from './support/mockEvents';

test('only mocked events are shown', async ({ page }) => {
  await login(page);

  await installEventMocks(page);

  await page.getByText(/Browse Events/).first().click();
  await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();

  const cards = page.getByTestId('event-card');
  await expect(cards).toHaveCount(4);
  for (const e of mockEvents) {
    await expect(cards.filter({ hasText: e.title })).toHaveCount(1);
  }
  await expect(page.getByText('World Tech Summit')).toHaveCount(0);

  for (const e of mockEvents) {
    const card = cards.filter({ hasText: e.title });
    await expect(card).toContainText(money(e.price));
    await expect(card.getByText(/seat/i).first()).toContainText(String(e.availableSeats));
    await expect(card.getByTestId('book-now-btn')).toHaveAttribute('href', `/events/${e.id}`);
    await expect(card.getByRole('link', { name: e.title })).toHaveAttribute('href', `/events/${e.id}`);
  }

  await page.getByPlaceholder(/Search events/).fill('Hyderabad');
  await expect(page).toHaveURL(/search=Hyderabad/);
  await page.getByRole('combobox').first().selectOption('Conference');
  await page.getByRole('combobox').nth(1).selectOption('Hyderabad');
  await expect(cards).toHaveCount(1);

  const shownTitle = (await cards.first().getByRole('heading').innerText()).trim();
  const chosen = mockEvents.find((e) => e.title === shownTitle);
  if (!chosen) throw new Error(`"${shownTitle}" is not in the mock data`);
  expect(chosen.category).toBe('Conference');
  expect(chosen.city).toBe('Hyderabad');

  await cards.first().getByTestId('book-now-btn').click();
  await expect(page).toHaveURL(new RegExp(`/events/${chosen.id}$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(chosen.title);
  await expect(page.getByText(money(chosen.price)).first()).toBeVisible();
  await expect(page.getByText(chosen.venue).first()).toBeVisible();
  await expect(page.getByText(chosen.city).first()).toBeVisible();
  await expect(page.getByText(/seat/i).first()).toContainText(String(chosen.availableSeats));

  const unitPrice = Number(chosen.price);
  const quantity = page.locator('#ticket-count');
  const total = valueOf(page, 'Total');

  await expect(quantity).toHaveText('1');
  await expect(total).toHaveText(money(unitPrice));
  await page.getByRole('button', { name: '+' }).click();
  await expect(quantity).toHaveText('2');
  await expect(total).toHaveText(money(unitPrice * 2));
});