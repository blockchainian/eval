import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  const calendar = await fetchEventCalendar();
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  for (const name of ['Content-Type', 'Content-Disposition']) {
    const header = calendar.headers.get(name);
    if (header) {
      headers.set(name, header);
    }
  }

  return new Response(calendar.body, { status: calendar.status, headers });
}
