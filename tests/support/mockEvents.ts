import { Page, Route } from '@playwright/test';
import { MockEvent } from './types';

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

export const mockEvents: MockEvent[] = [
  makeEvent(901, 'Hyderabad Tech Conference', 'Conference', 'Hyderabad', 'HITEC City Convention Centre', '1200', 500, 150),
  makeEvent(902, 'Delhi Lights Festival', 'Festival', 'Delhi', 'Pragati Maidan', '450', 2000, 80),
  makeEvent(903, 'Mumbai Rock Night', 'Concert', 'Mumbai', 'NSCI Dome, Worli', '2200', 3000, 300),
  makeEvent(904, 'Bangalore Automation Workshop', 'Workshop', 'Bangalore', 'Indiranagar Tech Hub', '800', 60, 25),
];

// the API is on another address, so the browser needs CORS headers on every fake reply
function corsHeaders(route: Route): Record<string, string> {
  const h = route.request().headers();
  return {
    'access-control-allow-origin': h['origin'] ?? '*',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': h['access-control-request-headers'] ?? '*',
    'access-control-allow-methods': 'GET, OPTIONS',
  };
}

export async function installEventMocks(page: Page): Promise<void> {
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