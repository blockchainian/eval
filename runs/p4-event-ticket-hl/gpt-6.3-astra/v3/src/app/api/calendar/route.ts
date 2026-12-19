import { fetchEventCalendar } from '@/lib/api/client';

export async function GET() {
  const calendar = await fetchEventCalendar();
  const headers = new Headers({ 'Cache-Control': 'no-store' });

  for (const name of ['Content-Type', 'Content-Disposition']) {
    const value = calendar.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  return new Response(calendar.body, { status: calendar.status, headers });
}
