import { expect, type APIRequestContext } from '@playwright/test';
import { createInitialStoreState } from '../mock-api/fixture';
import { getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

export const initial = createInitialStoreState();
export const eventApiUrl = `${getMockApiBaseUrl()}/api/events/${initial.event.slug}`;

export async function resetStore(request: APIRequestContext) {
  const response = await request.post(`${getMockApiBaseUrl()}/api/reset`);
  await expect(response).toBeOK();
}

export async function readEvent(request: APIRequestContext): Promise<EventDetail> {
  const response = await request.get(eventApiUrl);
  await expect(response).toBeOK();
  return response.json();
}

export async function readTicket(request: APIRequestContext): Promise<EventTicket> {
  const response = await request.get(`${eventApiUrl}/ticket`);
  await expect(response).toBeOK();
  return response.json();
}
