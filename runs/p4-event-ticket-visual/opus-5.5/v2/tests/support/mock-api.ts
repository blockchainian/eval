import type { APIRequestContext } from '@playwright/test';
import { expect } from '@playwright/test';

const EVENT_SLUG = 'ruby-sg-november-meetup';

export function getMockApiUrl(): string {
  return process.env.MOCK_API_URL ?? 'http://127.0.0.1:4010';
}

export async function resetMockApi(request: APIRequestContext): Promise<void> {
  const response = await request.post(`${getMockApiUrl()}/api/reset`);
  expect(response.ok()).toBeTruthy();
}

export async function readEvent(request: APIRequestContext) {
  const response = await request.get(`${getMockApiUrl()}/api/events/${EVENT_SLUG}`);
  expect(response.ok()).toBeTruthy();
  return response.json();
}

export async function readTicket(request: APIRequestContext) {
  const response = await request.get(`${getMockApiUrl()}/api/events/${EVENT_SLUG}/ticket`);
  expect(response.ok()).toBeTruthy();
  return response.json();
}
