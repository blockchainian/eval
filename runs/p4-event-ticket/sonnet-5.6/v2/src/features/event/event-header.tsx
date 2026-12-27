import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeaderProps {
  title: string;
  featuredIn: EventDetail['featuredIn'];
  schedule: EventDetail['schedule'];
  venue: EventDetail['venue'];
}

export function EventHeader({ title, featuredIn, schedule, venue }: EventHeaderProps) {
  return (
    <header>
      {/* Featured pill */}
      <a
        href={featuredIn.href}
        className="inline-flex h-7 items-center gap-2 rounded-lg bg-control/70 pr-3 pl-2 text-sm font-medium text-tertiary hover:bg-control max-md:h-11"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="size-[18px] rounded"
        />
        <span>
          {featuredIn.label} <span className="text-primary">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="size-3.5" />
      </a>

      <h1 className="mt-2 text-4xl leading-tight font-semibold tracking-tight text-balance lg:text-5xl lg:leading-[55px] lg:tracking-[-0.04em] lg:text-wrap">
        {title}
      </h1>

      {/* Date and venue */}
      <div className="mt-6 flex flex-col gap-3.5">
        <div className="flex items-center gap-4">
          <div
            aria-hidden
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-hairline text-center"
          >
            <span className="bg-control text-[10px] leading-4 font-semibold text-secondary">
              {schedule.monthShort}
            </span>
            <span className="text-base leading-[22px] font-medium text-secondary">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div>
            <p className="text-base leading-6 font-semibold">{schedule.displayDate}</p>
            <p className="text-sm text-secondary">{schedule.displayTimeRange}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-hairline text-secondary">
            <MapPin aria-hidden className="size-5" />
          </div>
          <div>
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-base leading-6 font-semibold max-md:-my-2.5 max-md:min-h-11 max-md:min-w-11"
            >
              {venue.name}
              <ArrowUpRight aria-hidden className="size-4 text-tertiary" />
            </a>
            <p className="text-sm text-secondary">{venue.city}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
