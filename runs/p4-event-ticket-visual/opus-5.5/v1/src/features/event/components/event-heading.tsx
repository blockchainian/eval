import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export interface EventHeadingProps {
  title: string;
  featuredIn: EventDetail['featuredIn'];
  schedule: Pick<EventDetail['schedule'], 'monthShort' | 'dayOfMonth' | 'displayDate' | 'displayTimeRange' | 'startAt'>;
  venue: Pick<EventDetail['venue'], 'name' | 'city' | 'mapUrl'>;
}

export function EventHeading({ title, featuredIn, schedule, venue }: EventHeadingProps) {
  return (
    <div className="flex flex-col items-start">
      <a
        href={featuredIn.href}
        className="-mx-0.5 flex min-h-11 items-center gap-2 rounded-lg px-1.5 text-[13px] font-medium outline-none transition-colors hover:bg-control focus-visible:ring-2 focus-visible:ring-ink/25 md:min-h-[27px] md:bg-ink/[0.04]"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={17}
          height={17}
          className="size-[17px] rounded-[4px]"
        />
        <span>
          <span className="text-ink-tertiary">{featuredIn.label}</span>{' '}
          <span className="text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="size-3.5 text-ink-tertiary" strokeWidth={2.25} />
      </a>

      <h1 className="mt-2 text-[2rem] leading-[1.2] font-bold text-ink md:mt-2.5 md:text-[2.5rem] lg:text-[44px] lg:leading-[54px]">
        {title}
      </h1>

      <dl className="mt-5 flex flex-col gap-3">
        <div className="flex items-center gap-4">
          <dt className="sr-only">Date and time</dt>
          <time
            dateTime={schedule.startAt}
            aria-hidden
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-line-strong text-center"
          >
            <span className="bg-ink/[0.05] py-px text-[9px] leading-[14px] font-semibold tracking-wide text-ink-secondary uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex-1 text-[15px] leading-[24px] font-medium text-ink">
              {schedule.dayOfMonth}
            </span>
          </time>
          <dd className="flex min-w-0 flex-col">
            <span className="text-[15.5px] leading-[23px] font-medium text-ink">{schedule.displayDate}</span>
            <span className="text-sm leading-[23px] text-ink-secondary">{schedule.displayTimeRange}</span>
          </dd>
        </div>

        <div className="flex items-center gap-4">
          <dt className="sr-only">Venue</dt>
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-line-strong text-ink-secondary"
          >
            <MapPin className="size-5" strokeWidth={1.75} />
          </span>
          <dd className="flex min-w-0 flex-col">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="-my-2.5 flex min-h-11 items-center gap-1 self-start rounded text-[15.5px] font-medium text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ink/25 md:my-0 md:min-h-[23px]"
            >
              {venue.name}
              <ArrowUpRight aria-hidden className="size-4 text-ink-tertiary" strokeWidth={2} />
              <span className="sr-only">(opens map in a new tab)</span>
            </a>
            <span className="text-sm leading-[23px] text-ink-secondary">{venue.city}</span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
