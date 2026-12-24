import { test as base, type APIRequestContext, type Page } from '@playwright/test';
import type { EventDetail, EventTicket, ViewerProfile } from '@/types/event';

const mockApiUrl = process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
const eventPath = '/api/events/ruby-sg-november-meetup';

async function resetMockApi(request: APIRequestContext) {
  const response = await request.post(`${mockApiUrl}/api/reset`);
  if (!response.ok()) {
    throw new Error(`Mock API reset failed with status ${response.status()}`);
  }
}

async function readMockApi<Payload>(
  request: APIRequestContext,
  path: string,
): Promise<Payload> {
  const response = await request.get(`${mockApiUrl}${path}`);
  if (!response.ok()) {
    throw new Error(`Mock API read of ${path} failed with status ${response.status()}`);
  }

  return (await response.json()) as Payload;
}

export function readEvent(request: APIRequestContext): Promise<EventDetail> {
  return readMockApi<EventDetail>(request, eventPath);
}

export function readTicket(request: APIRequestContext): Promise<EventTicket> {
  return readMockApi<EventTicket>(request, `${eventPath}/ticket`);
}

export function readViewer(request: APIRequestContext): Promise<ViewerProfile> {
  return readMockApi<ViewerProfile>(request, '/api/viewer');
}

/** Waits for scripts to settle so the first interaction reaches a hydrated page. */
export function openEventPage(page: Page) {
  return page.goto('/', { waitUntil: 'networkidle' });
}

export const test = base.extend<{ isolatedMockApi: void }>({
  isolatedMockApi: [
    async ({ request }, runTest) => {
      await resetMockApi(request);
      await runTest();
      await resetMockApi(request);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
