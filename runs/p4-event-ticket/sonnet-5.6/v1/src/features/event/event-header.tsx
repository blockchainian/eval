import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeaderProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventHeader({ title, featuredIn, schedule, venue }: EventHeaderProps) {
  return (
    <header>
      <a
        href={featuredIn.href}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-control/60 px-1.5 pr-2.5 text-sm text-muted md:min-h-[27px]"
      >
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} className="rounded-[4px]" />
        <span>
          {featuredIn.label} <span className="font-medium text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="size-3.5" />
      </a>

      <h1 className="mt-2 text-[34px] leading-[1.15] font-bold tracking-[-0.035em] md:text-5xl md:leading-[55px]">
        {title}
      </h1>

      {/* Schedule */}
      <div className="mt-5 flex items-center gap-4">
        <div aria-hidden className="flex size-10 flex-col overflow-hidden rounded-lg border border-line text-center">
          <span className="bg-control text-[10px] leading-[15px] font-semibold text-soft">{schedule.monthShort}</span>
          <span className="text-base leading-[23px] font-medium text-soft">{schedule.dayOfMonth}</span>
        </div>
        <div>
          <p className="text-base leading-6 font-semibold">{schedule.displayDate}</p>
          <p className="text-sm leading-[22px] text-soft">{schedule.displayTimeRange}</p>
        </div>
      </div>

      {/* Venue */}
      <div className="mt-3 flex items-center gap-4">
        <div aria-hidden className="flex size-10 items-center justify-center rounded-lg border border-line">
          <MapPin className="size-5 text-soft" />
        </div>
        <div>
          <a
            href={venue.mapUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 min-w-11 items-center gap-1 text-base leading-6 font-semibold md:min-h-0"
          >
            {venue.name}
            <ArrowUpRight aria-hidden className="size-4 text-muted" />
          </a>
          <p className="text-sm leading-[22px] text-soft">{venue.city}</p>
        </div>
      </div>
    </header>
  );
}
