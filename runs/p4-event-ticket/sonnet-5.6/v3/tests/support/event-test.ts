import { test as baseTest, type APIRequestContext, type Page } from '@playwright/test';
import type { EventDetail } from '../../src/types/event';

export { expect } from '@playwright/test';

export const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
export const eventApiUrl = `${mockApiUrl}/api/events/ruby-sg-november-meetup`;

// Every test starts from the pristine mock API store.
export const test = baseTest.extend<{ resetMockStore: void }>({
  resetMockStore: [
    async ({ request }, provide) => {
      await request.post(`${mockApiUrl}/api/reset`);
      await provide();
    },
    { auto: true },
  ],
});

export async function fetchStoredEvent(request: APIRequestContext): Promise<EventDetail> {
  const eventResponse = await request.get(eventApiUrl);
  return eventResponse.json();
}

// Waits for the network to settle so client components are hydrated before interaction.
export async function openEventPage(page: Page) {
  await page.goto('/', { waitUntil: 'networkidle' });
}
