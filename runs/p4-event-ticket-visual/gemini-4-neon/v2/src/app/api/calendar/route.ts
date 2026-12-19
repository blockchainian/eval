import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET(): Promise<Response> {
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;

  try {
    const response = await fetch(upstreamUrl, {
      cache: 'no-store',
    });

    if (!response.ok) {
      return new Response('Unable to generate calendar file.', {
        status: response.status,
      });
    }

    const icsBody = await response.text();
    const contentDisposition =
      response.headers.get('content-disposition') ??
      `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`;

    return new Response(icsBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Calendar service unavailable.', {
      status: 502,
    });
  }
}
