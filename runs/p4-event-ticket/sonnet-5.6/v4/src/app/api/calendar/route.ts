import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  const calendarResponse = await fetchEventCalendar();

  return new Response(calendarResponse.body, {
    headers: {
      'Content-Type': calendarResponse.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
      'Content-Disposition': calendarResponse.headers.get('Content-Disposition') ?? 'attachment',
      'Cache-Control': 'no-store',
    },
  });
}
