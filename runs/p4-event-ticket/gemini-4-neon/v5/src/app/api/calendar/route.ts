import { NextResponse } from 'next/server';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

const DEFAULT_CALENDAR_FILENAME = `${DEFAULT_EVENT_SLUG}.ics`;

export async function GET(): Promise<Response> {
  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${DEFAULT_EVENT_SLUG}/calendar.ics`;

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      cache: 'no-store',
    });

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        { error: 'Unable to fetch event calendar file.' },
        { status: 502 },
      );
    }

    const calendarBody = await upstreamResponse.text();
    const contentDisposition =
      upstreamResponse.headers.get('content-disposition') ??
      `attachment; filename="${DEFAULT_CALENDAR_FILENAME}"`;

    return new Response(calendarBody, {
      status: upstreamResponse.status,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach calendar service.' },
      { status: 502 },
    );
  }
}
