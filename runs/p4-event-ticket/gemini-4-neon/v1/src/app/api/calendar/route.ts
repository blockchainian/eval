import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      cache: 'no-store',
    });

    if (!upstreamResponse.ok) {
      return new Response('Failed to fetch calendar file.', {
        status: upstreamResponse.status,
      });
    }

    const icsBody = await upstreamResponse.text();

    return new Response(icsBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Calendar service unavailable.', { status: 502 });
  }
}
