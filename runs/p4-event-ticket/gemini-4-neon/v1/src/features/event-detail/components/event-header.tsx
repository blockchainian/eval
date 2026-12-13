import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

interface EventHeaderProps {
  title: string;
  featuredIn: EventDetail['featuredIn'];
  schedule: EventDetail['schedule'];
  venue: EventDetail['venue'];
}

export function EventHeader({
  title,
  featuredIn,
  schedule,
  venue,
}: EventHeaderProps) {
  return (
    <section aria-labelledby="event-title" className="space-y-4">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[rgba(19,21,23,0.08)] bg-white/85 px-2.5 py-1 text-xs transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none md:min-h-7"
      >
        <Image
          src={featuredIn.iconUrl}
          alt={featuredIn.region}
          width={18}
          height={18}
          className="size-[18px] rounded-[5px] object-cover"
        />
        <span className="text-[#5c6168]">
          {featuredIn.label}{' '}
          <strong className="font-semibold text-[#131517]">
            {featuredIn.region}
          </strong>
        </span>
        <ChevronRight className="size-3.5 text-[#878c94]" strokeWidth={2} />
      </a>

      <h1
        id="event-title"
        className="text-[1.75rem] leading-[1.12] font-bold tracking-[-0.025em] text-[#131517] sm:text-[2rem] lg:text-[2.25rem]"
      >
        {title}
      </h1>

      <div className="space-y-3 pt-1">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-[rgba(19,21,23,0.09)] bg-white text-center"
          >
            <span className="bg-[#f3f5f7] py-[2px] text-[9.5px] leading-tight font-semibold tracking-[0.06em] text-[#5c6168] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold text-[#131517] tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-semibold text-[#131517]">
              {schedule.displayDate}
            </p>
            <p className="mt-0.5 text-[13.5px] leading-snug text-[#5c6168] tabular-nums">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[rgba(19,21,23,0.09)] bg-white text-[#5c6168]"
          >
            <MapPin className="size-[18px]" strokeWidth={1.85} />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 text-[15px] leading-snug font-semibold text-[#131517] transition-colors hover:text-[#3d4248] focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-4 text-[#878c94] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#131517]"
                strokeWidth={1.9}
              />
            </a>
            <p className="mt-0.5 text-[13.5px] leading-snug text-[#5c6168]">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
