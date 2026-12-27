import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventOverviewProps {
  event: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;
}

export function EventOverview({ event }: EventOverviewProps) {
  const { title, featuredIn, schedule, venue } = event;

  return (
    <header>
      <a
        href={featuredIn.href}
        className="inline-flex h-[27px] items-center rounded-lg bg-chip pr-2.5 pl-[5px] text-[13px] text-tertiary outline-none hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:h-11"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="mr-2 rounded"
        />
        <span>
          {featuredIn.label}{' '}
          <span className="font-medium text-primary">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden="true" className="ml-1.5 size-3.5" />
      </a>

      <h1 className="mt-2.5 text-[34px] leading-[1.15] font-semibold tracking-tight break-words lg:text-5xl lg:leading-[55px]">
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-[13px]">
        <EventSchedule schedule={schedule} />
        <EventVenue venue={venue} />
      </div>
    </header>
  );
}

function EventSchedule({ schedule }: Pick<EventDetail, 'schedule'>) {
  return (
    <div className="flex items-center gap-4">
      <div
        aria-hidden="true"
        className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-subtle text-center font-semibold text-secondary"
      >
        <span className="bg-[#e6e8ea] text-[9px] leading-[15px] tracking-wide">
          {schedule.monthShort}
        </span>
        <span className="text-base leading-[23px] font-medium">{schedule.dayOfMonth}</span>
      </div>

      <div className="min-w-0">
        <p className="leading-6 font-medium">
          <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
        </p>
        <p className="text-sm leading-[21px] text-secondary">{schedule.displayTimeRange}</p>
      </div>
    </div>
  );
}

function EventVenue({ venue }: Pick<EventDetail, 'venue'>) {
  return (
    <a
      href={venue.mapUrl}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-4 self-start rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/60"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-subtle text-secondary">
        <MapPin aria-hidden="true" className="size-5" />
      </span>

      <span className="min-w-0">
        <span className="flex items-center gap-1.5 leading-6 font-medium">
          {venue.name}
          <ArrowUpRight aria-hidden="true" className="size-3.5 text-tertiary" />
        </span>
        <span className="block text-sm leading-[21px] text-secondary">{venue.city}</span>
      </span>
    </a>
  );
}
