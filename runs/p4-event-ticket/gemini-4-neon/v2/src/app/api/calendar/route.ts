import { NextResponse } from 'next/server';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET() {
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;

  try {
    const response = await fetch(upstreamUrl, {
      cache: 'no-store',
      headers: {
        Accept: 'text/calendar',
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: 'Unable to fetch calendar file.' },
        { status: response.status },
      );
    }

    const icsBody = await response.text();
    const contentDisposition =
      response.headers.get('content-disposition') ??
      `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`;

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
