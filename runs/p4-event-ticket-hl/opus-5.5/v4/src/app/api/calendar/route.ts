import { ApiRequestError, fetchEventCalendar } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    const { content, filename } = await fetchEventCalendar();

    return new Response(content, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const status = error instanceof ApiRequestError ? error.status : 502;

    return Response.json(
      { error: 'Calendar file is unavailable. Please try again.' },
      { status: status >= 500 ? 502 : status },
    );
  }
}
