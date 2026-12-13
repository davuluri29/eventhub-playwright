import { test, expect } from '@playwright/test';

test('filter events, open the matching card and compare the list', async ({ page }) => {
  const userEmail = process.env.EH_EMAIL;
  const userPassword = process.env.EH_PASSWORD;
  if (!userEmail || !userPassword) throw new Error('Set EH_EMAIL and EH_PASSWORD in .env');

  // 1. Sign in and open Events
  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(userEmail);
  await page.getByRole('textbox', { name: 'Password' }).fill(userPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.getByText('Browse Events', { exact: false }).first().click();
  await expect(page).not.toHaveURL(/\/login/);
  await page.getByText(/Browse Events/).first().click();
  await expect(page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();
  

  // 2. Filter
  const search = page.getByPlaceholder(/Search events/);
  const category = page.getByRole('combobox').first();
  const city = page.getByRole('combobox').nth(1);
  await search.fill('World');
  await category.selectOption('Conference');
  await city.selectOption('Hyderabad');

  // 3. Narrow to one card
  const cards = page.getByTestId('event-card');
  await expect(cards.first()).toBeVisible();
  const card = cards.filter({ hasText: 'World Tech Summit' });
  await expect(card).toHaveCount(1);

  // 4. Capture details from inside that card
  const title = (await card.getByRole('heading').innerText()).trim();
  const price = (await card.getByText(/\$\s?\d/).first().innerText()).trim();
  const seatsText = await card.getByText(/seat/i).first().innerText();
  const seats = Number(seatsText.replace(/,/g, '').match(/\d+/)?.[0]);

  expect(title).toBe('World Tech Summit');
  expect(price).toContain('$');
  expect(seats).toBeGreaterThan(0);

  // 5. Open the detail page from the same card
  await card.getByTestId('book-now-btn').click();
  await expect(page).toHaveURL(/\/events\//);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(page.getByText(price).first()).toBeVisible();

  // 6. Back to the list and clear filters
  await page.getByTestId('nav-events').click();
  await search.fill('');
  await category.selectOption({ index: 0 });
  await city.selectOption({ index: 0 });
  await expect(cards.nth(2)).toBeVisible(); // at least three cards

  // 7. Compare first, second and last titles
  const firstTitle = (await cards.first().getByRole('heading').innerText()).trim();
  const secondTitle = (await cards.nth(1).getByRole('heading').innerText()).trim();
  const lastTitle = (await cards.last().getByRole('heading').innerText()).trim();

  expect(firstTitle).not.toBe('');
  expect(secondTitle).not.toBe('');
  expect(lastTitle).not.toBe('');
  expect(firstTitle).not.toBe(lastTitle);
});