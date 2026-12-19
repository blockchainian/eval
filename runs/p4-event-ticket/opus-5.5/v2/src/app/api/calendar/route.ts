import { ApiRequestError, fetchEventCalendar } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    const { body, contentDisposition } = await fetchEventCalendar();

    return new Response(body, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': contentDisposition ?? 'attachment; filename="event.ics"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const status = error instanceof ApiRequestError ? error.status : 502;

    return Response.json({ error: 'Calendar is unavailable.' }, { status });
  }
}
