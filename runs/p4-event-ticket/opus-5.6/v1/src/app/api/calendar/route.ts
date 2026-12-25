import { fetchEventCalendar } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

const CALENDAR_UNAVAILABLE = 'The calendar file is unavailable. Please try again.';

export async function GET(): Promise<Response> {
  let calendar: Response;

  try {
    calendar = await fetchEventCalendar();
  } catch (error) {
    console.error('Calendar request failed', error);
    return new Response(CALENDAR_UNAVAILABLE, { status: 502 });
  }

  if (!calendar.ok) {
    return new Response(CALENDAR_UNAVAILABLE, { status: 502 });
  }

  return new Response(calendar.body, {
    headers: {
      'Content-Type': calendar.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
      'Content-Disposition':
        calendar.headers.get('Content-Disposition') ?? 'attachment; filename="event.ics"',
      'Cache-Control': 'no-store',
    },
  });
}
