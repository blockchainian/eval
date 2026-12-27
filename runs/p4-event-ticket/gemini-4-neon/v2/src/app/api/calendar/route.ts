import { NextResponse } from 'next/server';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

const CALENDAR_FILENAME = `${DEFAULT_EVENT_SLUG}.ics`;

export async function GET(): Promise<Response> {
  const calendarUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(DEFAULT_EVENT_SLUG)}/calendar.ics`;

  try {
    const calendarResponse = await fetch(calendarUrl, {
      cache: 'no-store',
    });

    if (!calendarResponse.ok) {
      return NextResponse.json(
        { error: 'Unable to fetch the event calendar invite.' },
        { status: 502 },
      );
    }

    const calendarIcsText = await calendarResponse.text();

    return new Response(calendarIcsText, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${CALENDAR_FILENAME}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to reach the calendar service.' },
      { status: 502 },
    );
  }
}
