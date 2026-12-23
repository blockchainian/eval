import { NextResponse } from 'next/server';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export const dynamic = 'force-dynamic';

export async function GET() {
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;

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

  const calendarText = await response.text();

  return new NextResponse(calendarText, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
