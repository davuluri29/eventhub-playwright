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
export interface Customer {
  name: string;
  email: string;
  phone: string;
}

// what we read from the confirmation page and later compare on other pages
export interface BookingRecord {
  title: string;
  reference: string;
  tickets: string;
  total: string;
  email: string;
}
// an event as the API returns it, with the seat counts
export interface ApiEvent extends EventSummary {
  totalSeats: number;
  availableSeats: number;
}
// a fake event for Assignment 5: everything the real API sends, plus the extra fields
export interface MockEvent extends ApiEvent {
  description: string;
  venue: string;
  eventDate: string;
  imageUrl: string;
  isStatic: boolean;
  userId: null;
  createdAt: string;
  updatedAt: string;
}
// what an event card shows in the list, read once and compared later
export interface EventCardInfo {
  title: string;
  price: string;
  seats: number;
}