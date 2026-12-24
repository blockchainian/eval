import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const calendarUrl = new URL(`/api/events/${DEFAULT_EVENT_SLUG}/calendar.ics`, getMockApiBaseUrl());
  return fetch(calendarUrl, { cache: 'no-store' });
}
