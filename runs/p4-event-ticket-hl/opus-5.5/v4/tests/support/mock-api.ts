import { test as base, expect, type APIRequestContext } from '@playwright/test';
import type { EventDetail } from '@/types/event';

const EVENT_SLUG = 'ruby-sg-november-meetup';

export const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';

export async function resetMockApi(request: APIRequestContext): Promise<void> {
  const response = await request.post(`${mockApiUrl}/api/reset`);

  expect(response.ok()).toBe(true);
}

export async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(`${mockApiUrl}/api/events/${EVENT_SLUG}`);

  expect(response.ok()).toBe(true);

  return (await response.json()) as EventDetail;
}

/** Playwright `test` that resets the mock API before every test. */
export const test = base.extend<{ freshMockApi: void }>({
  freshMockApi: [
    async ({ request }, use) => {
      await resetMockApi(request);
      await use();
    },
    { auto: true },
  ],
});
