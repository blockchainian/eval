import { NextResponse } from 'next/server';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get('slug') ?? DEFAULT_EVENT_SLUG;
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(slug)}/calendar.ics`;

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      cache: 'no-store',
    });

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        { error: 'Unable to fetch calendar file.' },
        { status: upstreamResponse.status },
      );
    }

    const icsBody = await upstreamResponse.text();
    const contentDisposition =
      upstreamResponse.headers.get('content-disposition') ??
      `attachment; filename="${slug}.ics"`;

    return new NextResponse(icsBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Calendar service is currently unavailable.' },
      { status: 502 },
    );
  }
}
