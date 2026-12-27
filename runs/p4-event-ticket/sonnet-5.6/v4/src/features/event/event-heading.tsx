import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeadingProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

const tileClassName = 'size-10 shrink-0 overflow-hidden rounded-lg border border-subtle';

export function EventHeading({ title, featuredIn, schedule, venue }: EventHeadingProps) {
  return (
    <div className="flex flex-col items-start">
      {/* Featured badge */}
      <a
        href={featuredIn.href}
        className="flex min-h-11 items-center gap-2 rounded-lg bg-control px-1.5 text-[0.8125rem] md:min-h-7"
      >
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} className="rounded" />
        <span className="text-tertiary">
          {featuredIn.label} <span className="font-medium text-primary">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="size-3.5 text-tertiary" />
      </a>

      <h1 className="mt-2 text-4xl leading-[1.15] font-semibold tracking-[-0.038em] md:text-5xl md:leading-[1.15]">
        {title}
      </h1>

      {/* Schedule */}
      <div className="mt-[21px] flex items-center gap-4">
        <div aria-hidden className={`${tileClassName} text-center`}>
          <div className="bg-control text-[0.625rem] leading-4 font-semibold text-tertiary">
            {schedule.monthShort}
          </div>
          <div className="text-base leading-6 font-medium text-secondary">{schedule.dayOfMonth}</div>
        </div>
        <div>
          <p className="text-base leading-6 font-medium">{schedule.displayDate}</p>
          <p className="text-sm text-secondary">{schedule.displayTimeRange}</p>
        </div>
      </div>

      {/* Venue */}
      <a
        href={venue.mapUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-3.5 flex min-h-11 items-center gap-4 md:min-h-10"
      >
        <span aria-hidden className={`${tileClassName} flex items-center justify-center`}>
          <MapPin className="size-5 text-secondary" />
        </span>
        <span>
          <span className="flex items-center gap-1 text-base leading-6 font-medium">
            {venue.name}
            <ArrowUpRight aria-hidden className="size-4 text-tertiary" />
          </span>
          <span className="block text-sm text-secondary">{venue.city}</span>
        </span>
      </a>
    </div>
  );
}
