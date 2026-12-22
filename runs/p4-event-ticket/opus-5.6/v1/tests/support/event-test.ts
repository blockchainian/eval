import { test as base, type APIRequestContext } from '@playwright/test';
import type { EventDetail, EventTicket, ViewerProfile } from '../../src/types/event';

const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const eventPath = '/api/events/ruby-sg-november-meetup';

/** Reads and resets the real mock API that the app under test is talking to. */
export class MockApi {
  constructor(private readonly request: APIRequestContext) {}

  async reset(): Promise<void> {
    const response = await this.request.post(`${mockApiUrl}/api/reset`);
    if (!response.ok()) {
      throw new Error(`Mock API reset failed with status ${response.status()}`);
    }
  }

  fetchViewer(): Promise<ViewerProfile> {
    return this.fetchJson('/api/viewer');
  }

  fetchEvent(): Promise<EventDetail> {
    return this.fetchJson(eventPath);
  }

  fetchTicket(): Promise<EventTicket> {
    return this.fetchJson(`${eventPath}/ticket`);
  }

  /** The API has no endpoint that lists messages, but entry ids are sequential. */
  async countStoredHostMessages(): Promise<number> {
    return this.countEntriesBeforeProbe('contact-host', { message: 'Probe' });
  }

  /** The API has no endpoint that lists reports, but entry ids are sequential. */
  async countStoredReports(): Promise<number> {
    return this.countEntriesBeforeProbe('report', { reason: 'Probe' });
  }

  private async countEntriesBeforeProbe(
    endpoint: string,
    probe: Record<string, string>,
  ): Promise<number> {
    const response = await this.request.post(`${mockApiUrl}${eventPath}/${endpoint}`, {
      data: probe,
    });
    const { entry } = (await response.json()) as { entry: { id: string } };
    const probePosition = Number(entry.id.split('_')[1]);

    return probePosition - 1;
  }

  private async fetchJson<Payload>(path: string): Promise<Payload> {
    const response = await this.request.get(`${mockApiUrl}${path}`);
    return (await response.json()) as Payload;
  }
}

/** Every test starts from, and leaves behind, the initial mock API state. */
export const test = base.extend<{ mockApi: MockApi }>({
  mockApi: [
    async ({ request }, provideFixture) => {
      const mockApi = new MockApi(request);
      await mockApi.reset();
      await provideFixture(mockApi);
      await mockApi.reset();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
