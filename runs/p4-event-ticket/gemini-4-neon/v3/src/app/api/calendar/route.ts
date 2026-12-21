import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET(): Promise<Response> {
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;

  const response = await fetch(upstreamUrl, {
    cache: 'no-store',
    headers: {
      Accept: 'text/calendar',
    },
  });

  if (!response.ok) {
    return new Response('Failed to fetch calendar file.', {
      status: response.status,
    });
  }

  const icsContent = await response.text();

  return new Response(icsContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
