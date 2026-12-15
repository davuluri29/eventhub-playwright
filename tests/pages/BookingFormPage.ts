import { expect, Page } from '@playwright/test';
import { BookingRecord, Customer } from '../support/types';
import { valueOf } from '../support/helpers';

export class BookingFormPage {
  constructor(private readonly page: Page) {}

  async setQuantity(quantity: number): Promise<void> {
    for (let i = 1; i < quantity; i++) {
      await this.page.getByRole('button', { name: '+' }).click();
    }
  }

  async fillCustomer(customer: Customer): Promise<void> {
    await this.page.getByRole('textbox', { name: 'Full Name*' }).fill(customer.name);
    await this.page.getByTestId('customer-email').fill(customer.email);
    await this.page.getByRole('textbox', { name: 'Phone Number*' }).fill(customer.phone);
  }

  // confirms the booking and returns what the confirmation page shows
  async confirm(customer: Customer): Promise<BookingRecord> {
    await this.page.getByRole('button', { name: 'Confirm Booking' }).click();
    await expect(this.page.getByText(/Booking Confirmed/)).toBeVisible();

    return {
      title: (await this.page.getByRole('heading', { level: 1 }).innerText()).trim(),
      reference: (await valueOf(this.page, 'Booking Ref').innerText()).trim(),
      tickets: (await valueOf(this.page, 'Tickets').innerText()).trim(),
      total: (await valueOf(this.page, 'Total').innerText()).trim(),
      email: customer.email,
    };
  }
}
