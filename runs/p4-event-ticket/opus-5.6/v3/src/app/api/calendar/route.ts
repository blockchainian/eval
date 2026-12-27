import { fetchEventCalendar } from '@/lib/api/client';

export async function GET(): Promise<Response> {
  try {
    const calendar = await fetchEventCalendar();

    return new Response(calendar.icsContent, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${calendar.fileName}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return Response.json({ error: 'The calendar file is unavailable.' }, { status: 502 });
  }
}
