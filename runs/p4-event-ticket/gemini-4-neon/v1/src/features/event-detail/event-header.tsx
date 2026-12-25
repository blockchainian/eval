import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeaderProps {
  event: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;
}

export function EventHeader({ event }: EventHeaderProps) {
  return (
    <header>
      <a
        href={event.featuredIn.href}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#e9ecef] px-2.5 py-1 text-[12.5px] font-medium text-[#5c6168] transition-colors hover:bg-[#e1e5e9] md:min-h-0"
      >
        <Image
          src={event.featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="size-[18px] shrink-0 rounded-sm object-cover"
        />
        <span>{event.featuredIn.label}</span>
        <span className="font-semibold text-[#131517]">
          {event.featuredIn.region}
        </span>
        <ChevronRight className="size-[13px] shrink-0" aria-hidden="true" />
      </a>

      <h1 className="mt-3 max-w-[500px] text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-[#131517] sm:text-[40px] lg:text-[46px]">
        {event.title}
      </h1>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-black/[0.08] bg-white/80"
          >
            <span className="w-full bg-black/[0.04] py-0.5 text-center text-[9px] font-semibold uppercase tracking-wider text-[#5c6168]">
              {event.schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[14px] font-semibold leading-tight text-[#131517]">
              {event.schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-[#131517]">
              {event.schedule.displayDate}
            </p>
            <p className="text-[13.5px] text-[#5c6168]">
              {event.schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-black/[0.08] bg-white/80"
          >
            <MapPin className="size-[17px] text-[#5c6168]" />
          </div>

          <div className="min-w-0">
            <a
              href={event.venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-[#131517] hover:underline md:min-h-0"
            >
              <span>{event.venue.name}</span>
              <ArrowUpRight
                className="size-3.5 shrink-0 text-[#5c6168]"
                aria-hidden="true"
              />
            </a>
            <p className="text-[13.5px] text-[#5c6168]">{event.venue.city}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
