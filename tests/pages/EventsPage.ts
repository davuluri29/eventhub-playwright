import { expect, Locator, Page } from '@playwright/test';
import { EventCardInfo } from '../support/types';

export class EventsPage {
  constructor(private readonly page: Page) {}

  get cards(): Locator {
    return this.page.getByTestId('event-card');
  }

  async open(): Promise<void> {
    await this.page.getByTestId('nav-events').click();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();
  }

  async filter(search: string, category: string, city: string): Promise<void> {
    await this.page.getByPlaceholder(/Search events/).fill(search);
    await this.page.getByRole('combobox').first().selectOption(category);
    await this.page.getByRole('combobox').nth(1).selectOption(city);
  }

  async clearFilters(): Promise<void> {
    await this.page.getByPlaceholder(/Search events/).fill('');
    await this.page.getByRole('combobox').first().selectOption({ index: 0 });
    await this.page.getByRole('combobox').nth(1).selectOption({ index: 0 });
  }

  cardFor(title: string): Locator {
    return this.cards.filter({ hasText: title });
  }

  async titleOf(card: Locator): Promise<string> {
    return (await card.getByRole('heading').innerText()).trim();
  }

  // reads title, price and seats from inside one card
  async readCard(card: Locator): Promise<EventCardInfo> {
    const title = await this.titleOf(card);
    const price = (await card.getByText(/\$\s?\d/).first().innerText()).trim();
    const seatsText = await card.getByText(/seat/i).first().innerText();
    const seats = Number(seatsText.replace(/,/g, '').match(/\d+/)?.[0]);
    return { title, price, seats };
  }

  async bookEvent(eventName: string): Promise<void> {
    const card = this.cardFor(eventName);
    await expect(card).toHaveCount(1);

    // fail fast, with a clear message, if the event has no seats left
    await expect(
      card.getByTestId('book-now-btn'),
      `"${eventName}" is Sold Out, so it cannot be booked`
    ).toBeEnabled({ timeout: 5_000 });

    // The list can re-render while filters apply, and a click on the old card is lost.
    // Click again until the browser really moves to the event page.
    await expect(async () => {
      if (/\/events\/\d+$/.test(this.page.url())) return;
      await card.getByTestId('book-now-btn').click({ timeout: 5_000 });
      await expect(this.page).toHaveURL(/\/events\/\d+$/, { timeout: 5_000 });
    }).toPass({ timeout: 20_000 });
  }
}