import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventCover({ title, imageUrl, themeColor }: { title: string; imageUrl: string; themeColor: string }) {
  return (
    <div className="relative isolate mx-auto aspect-square w-full max-w-[420px] self-start md:col-start-1 md:row-start-1">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-full opacity-25 blur-3xl"
        style={{ background: `radial-gradient(ellipse, ${themeColor} 30%, transparent 78%)` }}
      />
      <Image
        src={imageUrl}
        alt={title}
        width={658}
        height={658}
        sizes="(min-width: 1024px) 330px, (min-width: 768px) 34vw, (min-width: 460px) 420px, calc(100vw - 40px)"
        preload
        className="h-auto w-full rounded-[20px] border border-(--border-subtle)"
      />
    </div>
  );
}

export function EventOverview({ event }: { event: Pick<EventDetail, 'featuredIn' | 'title' | 'schedule' | 'venue'> }) {
  const { featuredIn, title, schedule, venue } = event;

  return (
    <section aria-labelledby="event-title">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border border-(--border-subtle) bg-(--surface-card) px-2.5 text-xs font-medium text-(--text-secondary) transition-colors hover:bg-(--surface-control) md:min-h-7"
      >
        <Image src={featuredIn.iconUrl} alt="" width={17} height={17} className="rounded-full" />
        <span>{featuredIn.label} <strong className="font-semibold text-(--text-primary)">{featuredIn.region}</strong></span>
        <ChevronRight size={13} aria-hidden="true" />
      </a>

      <h1 id="event-title" className="mt-3 mb-5 text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] font-bold tracking-[-0.05em] [overflow-wrap:anywhere]">
        {title}
      </h1>

      <div className="grid gap-3">
        <div className="flex min-h-11 items-center gap-3 tabular-nums">
          <div aria-hidden="true" className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-(--border-subtle) bg-(--surface-card) text-center">
            <span className="bg-(--surface-control) text-[9px] leading-3.5 font-semibold">{schedule.monthShort}</span>
            <span className="text-base leading-6 font-semibold">{schedule.dayOfMonth}</span>
          </div>
          <div>
            <div className="font-semibold">{schedule.displayDate}</div>
            <div className="text-sm text-(--text-secondary)">{schedule.displayTimeRange}</div>
          </div>
        </div>

        <a
          href={venue.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex min-h-11 w-fit max-w-full items-center gap-3 rounded-lg"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-(--border-subtle) bg-(--surface-card) text-(--text-secondary) transition-colors group-hover:bg-(--surface-control)">
            <MapPin size={19} aria-hidden="true" />
          </span>
          <span>
            <span className="flex items-center gap-1 font-semibold group-hover:underline">{venue.name} <ArrowUpRight size={14} aria-hidden="true" /></span>
            <span id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined} className="block text-sm text-(--text-secondary)">{venue.city}</span>
          </span>
        </a>
      </div>
    </section>
  );
}
