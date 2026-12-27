import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventHeading({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <header className="flex flex-col items-start">
      {/* Featured pill */}
      <a
        href={featuredIn.href}
        className="flex min-h-7 items-center gap-2 rounded-lg bg-black/[0.02] py-1 pr-2 pl-2 text-[13px] text-(--text-tertiary) max-md:min-h-11"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="mr-1 size-[18px] rounded"
        />
        <span>
          {featuredIn.label}{' '}
          <span className="font-medium text-(--text-primary)">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-3.5" />
      </a>

      <h1 className="mt-2.5 text-4xl leading-tight font-semibold tracking-[-0.037em] text-(--text-primary) md:text-5xl md:leading-[55px]">
        {event.title}
      </h1>

      {/* Date */}
      <div className="mt-5 flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-(--border-subtle) text-center"
        >
          <span className="bg-(--surface-control) text-[10px] leading-4 font-semibold text-(--text-secondary)">
            {schedule.monthShort}
          </span>
          <span className="text-base leading-[22px] font-medium text-(--text-secondary)">
            {schedule.dayOfMonth}
          </span>
        </div>
        <div className="leading-[22px]">
          <p className="text-base font-medium">
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          </p>
          <p className="text-sm text-(--text-secondary)">{schedule.displayTimeRange}</p>
        </div>
      </div>

      {/* Venue */}
      <a href={venue.mapUrl} target="_blank" rel="noreferrer" className="mt-3.5 flex items-center gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-(--border-subtle)">
          <MapPin aria-hidden="true" className="size-5 text-(--text-tertiary)" />
        </span>
        <span className="leading-[22px]">
          <span className="flex items-center gap-1.5 text-base font-medium">
            {venue.name}
            <ArrowUpRight aria-hidden="true" className="size-4 text-(--text-tertiary)" />
          </span>
          <span className="block text-sm text-(--text-secondary)">{venue.city}</span>
        </span>
      </a>
    </header>
  );
}
