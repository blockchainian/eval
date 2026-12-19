import { NextResponse } from 'next/server';
import { DEFAULT_EVENT_SLUG, getMockApiBaseUrl } from '@/config/env';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawSlug = searchParams.get('slug')?.trim();
  const slug = rawSlug && /^[a-z0-9-]+$/i.test(rawSlug) ? rawSlug : DEFAULT_EVENT_SLUG;

  const upstreamUrl = `${getMockApiBaseUrl()}/api/events/${encodeURIComponent(slug)}/calendar.ics`;

  try {
    const upstreamResponse = await fetch(upstreamUrl, {
      cache: 'no-store',
      headers: {
        Accept: 'text/calendar',
      },
    });

    if (!upstreamResponse.ok) {
      return NextResponse.json(
        { error: 'Unable to download event calendar file.' },
        { status: upstreamResponse.status },
      );
    }

    const icsContent = await upstreamResponse.text();

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${slug}.ics"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Calendar service is currently unavailable.' },
      { status: 502 },
    );
  }
}
