import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventSummaryProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventSummary({ title, featuredIn, schedule, venue }: EventSummaryProps) {
  return (
    <div className="flex flex-col items-start">
      {/* Featured badge */}
      <a href={featuredIn.href} className="group inline-flex items-center max-md:min-h-11">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-control py-1 pr-2 pl-1.5 text-sm transition-colors group-hover:bg-neutral-200">
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={17}
            height={17}
            className="size-[17px] rounded-full"
          />
          <span className="text-secondary">
            {featuredIn.label} <span className="font-medium text-primary">{featuredIn.region}</span>
          </span>
          <ChevronRight className="size-3.5 text-secondary" aria-hidden="true" />
        </span>
      </a>

      <h1 className="mt-2 text-[2rem] leading-[1.12] font-bold tracking-[-0.03em] text-balance md:mt-3 lg:text-[2.75rem]">
        {title}
      </h1>

      {/* Schedule */}
      <div className="mt-5 flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-neutral-300 text-center tabular-nums"
        >
          <span className="bg-neutral-200 text-[9px] leading-[13px] font-semibold text-secondary">
            {schedule.monthShort}
          </span>
          <span className="flex flex-1 items-center justify-center text-base leading-none font-medium text-secondary">
            {schedule.dayOfMonth}
          </span>
        </div>

        <div className="min-w-0 tabular-nums">
          <p className="leading-6 font-medium">
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          </p>
          <p className="text-sm text-secondary">{schedule.displayTimeRange}</p>
        </div>
      </div>

      {/* Venue */}
      <div className="mt-4 flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-secondary"
        >
          <MapPin className="size-5" />
        </div>

        <div className="min-w-0">
          <a
            href={venue.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex w-fit items-center gap-1 leading-6 font-medium max-md:-my-2.5 max-md:min-h-11"
          >
            {venue.name}
            <ArrowUpRight
              className="size-4 text-secondary transition-colors group-hover:text-primary"
              aria-hidden="true"
            />
          </a>
          <p className="text-sm text-secondary">{venue.city}</p>
        </div>
      </div>
    </div>
  );
}
