import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const url = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;
  return fetch(url, { cache: 'no-store' });
}
