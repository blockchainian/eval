import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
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
    <section aria-labelledby="event-title">
      <div id="featured-singapore">
        <a
          href={featuredIn.href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 text-[12.5px] shadow-[0_1px_2px_rgba(19,21,23,0.04)] ring-1 ring-black/[0.06] transition-colors hover:bg-white md:min-h-0"
        >
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={16}
            height={16}
            className="size-4 rounded-[4px] object-cover"
          />
          <span className="text-[#5c6168]">{featuredIn.label}</span>
          <span className="font-semibold text-[#131517]">{featuredIn.region}</span>
          <ChevronRight className="size-3.5 text-[#5c6168]" aria-hidden="true" />
        </a>
      </div>

      <h1
        id="event-title"
        className="mt-3 text-[32px] leading-[1.12] font-bold tracking-[-0.025em] text-[#131517] sm:text-[42px]"
      >
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(19,21,23,0.03)]"
          >
            <span className="bg-[#efeff2] py-[1px] text-center text-[9px] font-semibold tracking-wider text-[#5c6168] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold text-[#131517]">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-semibold text-[#131517]">
              {schedule.displayDate}
            </p>
            <p className="mt-0.5 text-[13.5px] leading-snug text-[#5c6168]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.08] bg-white text-[#5c6168] shadow-[0_1px_2px_rgba(19,21,23,0.03)]"
          >
            <MapPin className="size-[18px]" />
          </div>
          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-[15px] leading-snug font-semibold text-[#131517] transition-colors hover:underline md:min-h-0"
            >
              <span>{venue.name}</span>
              <ArrowUpRight className="size-3.5 text-[#5c6168]" aria-hidden="true" />
            </a>
            <p className="text-[13.5px] leading-snug text-[#5c6168] md:mt-0.5">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
