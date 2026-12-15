export interface EventSummary {
  id: number;
  title: string;
  category: string;
  city: string;
  price: string; // the API sends price as text, for example "2500"
}

export interface ApiBooking {
  id: number;
  bookingRef: string;
  quantity: number;
  totalPrice: string; // text as well, for example "600"
  status: string;
  customerEmail: string;
  event: EventSummary;
}