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
    <div>
      <a
        href={featuredIn.href}
        className="inline-flex h-[27px] items-center gap-1.5 rounded-full bg-[#eceef0] pr-2.5 pl-1.5 text-[13px] leading-none transition-colors hover:bg-[#e3e6e9]"
      >
        <Image
          src={featuredIn.iconUrl}
          alt={featuredIn.region}
          width={18}
          height={18}
          className="size-[18px] rounded-[5px] object-cover"
        />
        <span className="text-[#787d85]">{featuredIn.label}</span>
        <span className="font-medium text-[#131517]">{featuredIn.region}</span>
        <ChevronRight className="size-3.5 text-[#8a8f97]" aria-hidden="true" />
      </a>

      <h1 className="mt-3.5 max-w-[460px] text-[36px] leading-[1.1] font-semibold tracking-[-0.03em] text-[#131517] md:text-[48px]">
        {title}
      </h1>

      <div className="mt-[22px] flex flex-col gap-[16px]">
        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-[#e4e6ea] bg-[#f8f9fa]"
          >
            <span className="flex h-[15px] w-full items-center justify-center bg-[#e7e8eb] text-[8.5px] font-semibold tracking-[0.04em] text-[#666b73] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold text-[#4b4f56]">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15.5px] leading-[1.3] font-semibold text-[#131517]">
              {schedule.displayDate}
            </p>
            <p className="mt-0.5 text-[13.5px] leading-[1.35] text-[#5c6168]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[#e4e6ea] bg-[#f8f9fa] text-[#666b73]"
          >
            <MapPin className="size-[19px] stroke-[1.75]" />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[15.5px] leading-[1.3] font-semibold text-[#131517] transition-colors hover:underline"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-3.5 text-[#8a8f97]"
                aria-hidden="true"
              />
            </a>
            <p className="mt-0.5 text-[13.5px] leading-[1.35] text-[#5c6168]">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
