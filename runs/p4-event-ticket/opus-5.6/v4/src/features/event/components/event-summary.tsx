import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventSummaryProps {
  event: EventDetail;
}

export function EventSummary({ event }: EventSummaryProps) {
  const { featuredIn, schedule, venue } = event;

  return (
    <section aria-label="Event summary" className="mb-[27px]">
      <a
        href={featuredIn.href}
        className="inline-flex h-11 max-w-full items-center rounded-md bg-control pr-1.5 pl-[5px] align-top text-[13px] tracking-normal text-tertiary transition-colors outline-none hover:bg-control-hover focus-visible:ring-2 focus-visible:ring-primary md:h-[27px]"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="mr-2 size-[18px] shrink-0 rounded"
        />
        <span className="truncate">
          {featuredIn.label}{' '}
          <span className="font-medium text-primary">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="ml-1 size-4 shrink-0 text-icon-tertiary" />
      </a>

      <h1 className="mt-[9px] text-4xl leading-[1.15] font-semibold tracking-[-0.039em] break-words text-primary md:text-[48px] md:leading-[55px]">
        {event.title}
      </h1>

      <div className="mt-[23px] flex gap-4 md:h-10">
        <EventDateTile
          monthShort={schedule.monthShort}
          dayOfMonth={schedule.dayOfMonth}
        />
        <div className="-mt-0.5 min-w-0">
          <p className="text-base font-medium text-primary">
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          </p>
          <p className="mt-px text-sm text-secondary">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <div className="mt-[18px] flex gap-4 md:h-10">
        <div
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-subtle text-secondary"
        >
          <MapPin className="size-5" />
        </div>
        <div className="-mt-0.5 min-w-0">
          <a
            href={venue.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 w-fit items-center gap-1.5 rounded-sm text-base font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary md:min-h-6"
          >
            {venue.name}
            <ArrowUpRight aria-hidden className="size-3.5 shrink-0 text-icon-tertiary" />
            <span className="sr-only">(opens map in a new tab)</span>
          </a>
          <p className="mt-px text-sm text-secondary">{venue.city}</p>
        </div>
      </div>
    </section>
  );
}

function EventDateTile({
  monthShort,
  dayOfMonth,
}: Pick<EventDetail['schedule'], 'monthShort' | 'dayOfMonth'>) {
  return (
    <div
      aria-hidden
      className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-subtle text-center font-medium text-secondary"
    >
      <span className="h-[15px] bg-control-hover text-[9px] leading-[15px] font-semibold">
        {monthShort}
      </span>
      <span className="text-base leading-[23px]">{dayOfMonth}</span>
    </div>
  );
}
