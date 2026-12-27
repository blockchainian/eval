import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

const CALENDAR_FILENAME = `${DEFAULT_EVENT_SLUG}.ics`;

export async function GET(): Promise<Response> {
  const calendarUpstreamUrl = `${getMockApiBaseUrl()}/api/events/${DEFAULT_EVENT_SLUG}/calendar.ics`;

  try {
    const upstreamResponse = await fetch(calendarUpstreamUrl, {
      cache: 'no-store',
    });

    if (!upstreamResponse.ok) {
      return Response.json(
        { error: 'Failed to load event calendar file.' },
        {
          status: 502,
          headers: { 'Cache-Control': 'no-store' },
        },
      );
    }

    const calendarIcsText = await upstreamResponse.text();

    return new Response(calendarIcsText, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${CALENDAR_FILENAME}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return Response.json(
      { error: 'Calendar service is currently unavailable.' },
      {
        status: 502,
        headers: { 'Cache-Control': 'no-store' },
      },
    );
  }
}
