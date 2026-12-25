import { expect, type APIRequestContext } from '@playwright/test';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '../src/config/env';
import type { EventDetail, EventTicket } from '../src/types/event';

const mockApiUrl = getMockApiBaseUrl();
const eventApiUrl = `${mockApiUrl}/api/events/${DEFAULT_EVENT_SLUG}`;

export async function resetEvent(request: APIRequestContext) {
  const response = await request.post(`${mockApiUrl}/api/reset`);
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

export async function readHostMessages(request: APIRequestContext): Promise<{
  messages: { message: string }[];
}> {
  const response = await request.get(`${eventApiUrl}/contact-host`);
  await expect(response).toBeOK();
  return response.json();
}

export async function readEventReports(request: APIRequestContext): Promise<{
  reports: { reason: string }[];
}> {
  const response = await request.get(`${eventApiUrl}/report`);
  await expect(response).toBeOK();
  return response.json();
}
