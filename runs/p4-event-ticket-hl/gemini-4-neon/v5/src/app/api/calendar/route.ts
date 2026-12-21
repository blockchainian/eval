import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug') ?? DEFAULT_EVENT_SLUG;
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(slug)}/calendar.ics`;

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      cache: 'no-store',
    });

    if (!upstreamResponse.ok) {
      return new Response('Failed to generate calendar invite.', {
        status: upstreamResponse.status,
      });
    }

    const icsBody = await upstreamResponse.text();
    const contentDisposition =
      upstreamResponse.headers.get('content-disposition') ??
      `attachment; filename="${slug}.ics"`;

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
