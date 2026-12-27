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
    <header className="space-y-4">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-[28px] max-md:min-h-[44px] items-center gap-1.5 rounded-full bg-[#e9ebef]/90 px-2.5 py-1 text-[12px] font-medium text-[#5c6168] transition-colors hover:bg-[#e1e4ea] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={16}
          height={16}
          className="size-4 rounded-[4px] object-cover"
        />
        <span>
          {featuredIn.label}{' '}
          <span className="font-semibold text-[#131517]">
            {featuredIn.region}
          </span>
        </span>
        <ChevronRight className="size-3.5 text-[#5c6168]" aria-hidden="true" />
      </a>

      <h1 className="max-w-[440px] text-[38px] leading-[1.1] font-bold tracking-[-0.03em] text-[#131517] sm:text-[48px]">
        {title}
      </h1>

      <div className="space-y-3 pt-0.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-[10px] border border-[rgba(19,21,23,0.1)] bg-[#f8f8fa]"
          >
            <span className="w-full bg-[rgba(19,21,23,0.05)] py-[2px] text-center text-[9px] leading-none font-bold tracking-[0.04em] text-[#5c6168] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center text-[15px] leading-none font-semibold text-[#131517]">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] leading-[1.3] font-semibold text-[#131517]">
              {schedule.displayDate}
            </p>
            <p className="mt-0.5 text-[13px] leading-[1.35] text-[#5c6168]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[rgba(19,21,23,0.1)] bg-[#f8f8fa] text-[#5c6168]"
          >
            <MapPin className="size-[18px]" strokeWidth={1.75} />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex max-md:min-h-[44px] items-center gap-1 text-[15px] leading-[1.3] font-semibold text-[#131517] transition-colors hover:text-[#3d4147] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-4 text-[#5c6168] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
            <p className="mt-0.5 text-[13px] leading-[1.35] text-[#5c6168]">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
