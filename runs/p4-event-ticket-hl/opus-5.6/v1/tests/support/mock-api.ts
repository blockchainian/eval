import { test as base, expect, type APIRequestContext } from '@playwright/test';
import type { EventDetail, EventTicket, ViewerProfile } from '../../src/types/event';

const MOCK_API_URL = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const EVENT_API_URL = `${MOCK_API_URL}/api/events/ruby-sg-november-meetup`;

/** Talks to the mock API directly, so tests can check what the app really persisted. */
class MockApi {
  constructor(private readonly request: APIRequestContext) {}

  async reset(): Promise<void> {
    const response = await this.request.post(`${MOCK_API_URL}/api/reset`);
    expect(response.ok()).toBe(true);
  }

  async readEvent(): Promise<EventDetail> {
    const response = await this.request.get(EVENT_API_URL);
    return response.json();
  }

  async readTicket(): Promise<EventTicket> {
    const response = await this.request.get(`${EVENT_API_URL}/ticket`);
    return response.json();
  }

  async readViewer(): Promise<ViewerProfile> {
    const response = await this.request.get(`${MOCK_API_URL}/api/viewer`);
    return response.json();
  }

  /** The API has no read endpoint for messages, but new entry ids reveal the stored count. */
  async countHostMessages(): Promise<number> {
    const response = await this.request.post(`${EVENT_API_URL}/contact-host`, {
      data: { message: 'Count probe' },
    });
    const { entry } = await response.json();
    return Number(entry.id.replace('msg_', '')) - 1;
  }

  /** Same technique as countHostMessages. */
  async countReports(): Promise<number> {
    const response = await this.request.post(`${EVENT_API_URL}/report`, {
      data: { reason: 'Count probe' },
    });
    const { entry } = await response.json();
    return Number(entry.id.replace('rpt_', '')) - 1;
  }
}

/** Every test starts from, and leaves behind, the pristine fixture state. */
export const test = base.extend<{ mockApi: MockApi }>({
  mockApi: [
    async ({ request }, provideMockApi) => {
      const mockApi = new MockApi(request);
      await mockApi.reset();
      await provideMockApi(mockApi);
      await mockApi.reset();
    },
    { auto: true },
  ],
});

export { expect };
