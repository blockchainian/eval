import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const slug = encodeURIComponent(DEFAULT_EVENT_SLUG);
  const url = `${getMockApiBaseUrl()}/api/events/${slug}/calendar.ics`;

  try {
    return await fetch(url, { cache: 'no-store' });
  } catch {
    return new Response(null, { status: 502 });
  }
}
