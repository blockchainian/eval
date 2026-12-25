import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';
import type { EventDetail, EventTicket } from '@/types/event';

async function requestMockApi(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`${getMockApiBaseUrl()}${path}`, init);

  if (!response.ok) {
    throw new Error(`Mock API responded with ${response.status} for ${path}`);
  }

  return response;
}

export async function resetMockApi(): Promise<void> {
  await requestMockApi('/api/reset', { method: 'POST' });
}

export async function fetchEvent(): Promise<EventDetail> {
  const response = await requestMockApi(`/api/events/${DEFAULT_EVENT_SLUG}`);
  return (await response.json()) as EventDetail;
}

export async function fetchTicket(): Promise<EventTicket> {
  const response = await requestMockApi(`/api/events/${DEFAULT_EVENT_SLUG}/ticket`);
  return (await response.json()) as EventTicket;
}
