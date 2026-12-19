import { ApiRequestError, fetchEventCalendar } from '@/lib/api/client';
import { DEFAULT_EVENT_SLUG } from '@/config/env';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    const upstream = await fetchEventCalendar();

    return new Response(await upstream.text(), {
      headers: {
        'Content-Type': upstream.headers.get('Content-Type') ?? 'text/calendar; charset=utf-8',
        'Content-Disposition':
          upstream.headers.get('Content-Disposition') ??
          `attachment; filename="${DEFAULT_EVENT_SLUG}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof ApiRequestError) {
      return Response.json({ error: error.message }, { status: 502 });
    }

    throw error;
  }
}
