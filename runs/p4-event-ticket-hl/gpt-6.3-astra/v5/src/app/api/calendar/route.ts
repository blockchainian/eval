import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const calendarUrl = `${getMockApiBaseUrl()}/api/events/${DEFAULT_EVENT_SLUG}/calendar.ics`;
  try {
    return await fetch(calendarUrl, { cache: 'no-store' });
  } catch {
    return new Response('Calendar unavailable.', { status: 502 });
  }
}
