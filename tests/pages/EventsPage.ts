import { expect, Page } from '@playwright/test';

export class EventsPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.getByTestId('nav-events').click();
  }

  async filter(search: string, category: string, city: string): Promise<void> {
    await this.page.getByPlaceholder(/Search events/).fill(search);
    await this.page.getByRole('combobox').first().selectOption(category);
    await this.page.getByRole('combobox').nth(1).selectOption(city);
  }

   async bookEvent(eventName: string): Promise<void> {
    const card = this.page.getByTestId('event-card').filter({ hasText: eventName });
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