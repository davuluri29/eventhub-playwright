import { expect, Locator, Page } from '@playwright/test';
import { BookingRecord } from '../support/types';
import { valueOf } from '../support/helpers';

export class BookingsPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.getByTestId('nav-bookings').click();
  }

  // a card is always found by its unique reference, never by position
  cardFor(reference: string): Locator {
    return this.page.getByTestId('booking-card').filter({ hasText: reference });
  }

  async expectCard(booking: BookingRecord): Promise<void> {
    const card = this.cardFor(booking.reference);
    const ticketText = booking.tickets === '1' ? '1 ticket' : `${booking.tickets} tickets`;

    await expect(card).toHaveCount(1);
    await expect(card.getByText('confirmed', { exact: true })).toBeVisible();
    await expect(card.getByRole('heading')).toHaveText(booking.title);
    await expect(card).toContainText(ticketText);
    await expect(card.getByText(booking.total, { exact: true })).toBeVisible();
  }

  async openDetails(reference: string): Promise<void> {
    await this.cardFor(reference).getByRole('button', { name: 'View Details' }).click();
  }

  // `other` is the second booking, which must NOT appear on this booking's page
  async expectDetails(booking: BookingRecord, other: BookingRecord): Promise<void> {
    await expect(this.page).toHaveURL(/\/bookings\/\d+$/);
    await expect(this.page.getByText(booking.reference, { exact: true }).first()).toBeVisible();
    await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(booking.title);
    await expect(this.page.getByText(booking.email, { exact: true })).toBeVisible();
    await expect(valueOf(this.page, 'Tickets')).toHaveText(booking.tickets);
    await expect(valueOf(this.page, 'Total Paid')).toHaveText(booking.total);
    await expect(this.page.getByRole('main')).not.toContainText(other.reference);
  }
}
