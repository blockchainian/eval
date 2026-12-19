import { ApiRequestError, fetchEventCalendar } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    const { body, filename } = await fetchEventCalendar();

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const status = error instanceof ApiRequestError ? error.status : 502;
    const message = error instanceof Error ? error.message : 'Calendar unavailable.';

    return Response.json({ error: message }, { status });
  }
}
