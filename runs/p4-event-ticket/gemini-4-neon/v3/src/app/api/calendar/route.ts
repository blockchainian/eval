import { NextResponse } from 'next/server';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;

  try {
    const upstream = await fetch(upstreamUrl, {
      cache: 'no-store',
      headers: {
        Accept: 'text/calendar',
      },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: 'Unable to fetch event calendar.' },
        { status: upstream.status },
      );
    }

    const icsContent = await upstream.text();
    const contentDisposition =
      upstream.headers.get('content-disposition') ??
      `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`;

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Calendar service is unavailable.' },
      { status: 502 },
    );
  }
}
