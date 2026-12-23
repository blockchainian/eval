import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import type { EventDetail, EventTicket } from '../../src/types/event';

const MOCK_API_URL = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const EVENT_URL = `${MOCK_API_URL}/api/events/ruby-sg-november-meetup`;

class MockApi {
  constructor(private readonly request: APIRequestContext) {}

  async reset(): Promise<void> {
    const response = await this.request.post(`${MOCK_API_URL}/api/reset`);
    expect(response.ok()).toBe(true);
  }

  async fetchEvent(): Promise<EventDetail> {
    const response = await this.request.get(EVENT_URL);
    return response.json();
  }

  async fetchTicket(): Promise<EventTicket> {
    const response = await this.request.get(`${EVENT_URL}/ticket`);
    return response.json();
  }
}

interface EventFixtures {
  mockApi: MockApi;
  /** The event as the mock API returned it before the test changed anything. */
  initialEvent: EventDetail;
}

export const test = base.extend<EventFixtures>({
  mockApi: [
    async ({ request }, runTest) => {
      const mockApi = new MockApi(request);

      await mockApi.reset();
      await runTest(mockApi);
      await mockApi.reset();
    },
    { auto: true },
  ],

  initialEvent: async ({ mockApi }, runTest) => {
    const initialEvent = await mockApi.fetchEvent();
    await runTest(initialEvent);
  },
});

/** Waits for the network to settle so that client components are hydrated before interaction. */
export async function openEventPage(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'networkidle' });
}

export async function reloadEventPage(page: Page): Promise<void> {
  await page.reload({ waitUntil: 'networkidle' });
}

export { expect };
