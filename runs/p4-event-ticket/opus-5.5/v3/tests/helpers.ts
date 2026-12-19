import type { Locator, Page } from '@playwright/test';
import type { EventDetail, EventTicket, ViewerProfile } from '../src/types/event';

const MOCK_API_URL = process.env.MOCK_API_URL || 'http://127.0.0.1:4010';
const EVENT_PATH = '/api/events/ruby-sg-november-meetup';

async function getMockApi<T>(path: string): Promise<T> {
  const response = await fetch(`${MOCK_API_URL}${path}`, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`GET ${path} failed with ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function resetMockApi(): Promise<void> {
  const response = await fetch(`${MOCK_API_URL}/api/reset`, { method: 'POST' });
  if (!response.ok) {
    throw new Error(`POST /api/reset failed with ${response.status}`);
  }
}

export function fetchEvent(): Promise<EventDetail> {
  return getMockApi<EventDetail>(EVENT_PATH);
}

export function fetchTicket(): Promise<EventTicket> {
  return getMockApi<EventTicket>(`${EVENT_PATH}/ticket`);
}

export function fetchViewer(): Promise<ViewerProfile> {
  return getMockApi<ViewerProfile>('/api/viewer');
}

export function getRegistrationCard(page: Page): Locator {
  return page.getByRole('region', { name: /You're In|Registration Canceled/ });
}
