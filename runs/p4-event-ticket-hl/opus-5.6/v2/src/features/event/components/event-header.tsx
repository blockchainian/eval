import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeaderProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventHeader({ title, featuredIn, schedule, venue }: EventHeaderProps) {
  return (
    <header>
      <a
        href={featuredIn.href}
        className="inline-flex h-[27px] items-center rounded-lg bg-[#eceef0] pr-1.5 pl-[5px] text-[13px] tracking-[-0.013em] outline-none hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-primary/70 max-md:h-11 max-md:pl-3"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="mr-2 rounded"
        />
        <span className="text-tertiary">{featuredIn.label}</span>
        <span className="ml-1 font-medium">{featuredIn.region}</span>
        <ChevronRight aria-hidden="true" className="ml-1 size-4 text-tertiary" />
      </a>

      <h1 className="mt-[7px] text-4xl leading-[1.17] font-semibold tracking-[-0.03em] break-words max-md:mt-3 lg:text-[47px]">
        {title}
      </h1>

      <div className="mt-[21px] flex items-center gap-4">
        <div
          aria-hidden="true"
          className="size-10 shrink-0 overflow-hidden rounded-lg border border-[#e4e5e7] text-center font-medium text-secondary"
        >
          <div className="h-[15px] bg-[#e5e5e7] text-[9px] leading-[15px] font-semibold tracking-wide">
            {schedule.monthShort}
          </div>
          <div className="text-base leading-[23px]">{schedule.dayOfMonth}</div>
        </div>
        <div>
          <p className="leading-6 font-medium">
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          </p>
          <p className="text-sm leading-[21px] text-secondary">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <div className="mt-[13px] flex items-center gap-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#e4e5e7] text-secondary">
          <MapPin aria-hidden="true" className="size-[22px]" />
        </div>
        <div>
          <a
            href={venue.mapUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded leading-6 font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-primary/70 max-md:-my-2.5 max-md:min-h-11"
          >
            {venue.name}
            <ArrowUpRight aria-hidden="true" className="size-3.5 text-tertiary" />
          </a>
          <p className="text-sm leading-[21px] text-secondary">{venue.city}</p>
        </div>
      </div>
    </header>
  );
}
