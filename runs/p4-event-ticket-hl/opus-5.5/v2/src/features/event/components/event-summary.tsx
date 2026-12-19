import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventSummaryProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

const tileClass =
  'flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-hairline text-ink-secondary';

export function EventSummary({ title, featuredIn, schedule, venue }: EventSummaryProps) {
  return (
    <div className="flex flex-col">
      <a
        href={featuredIn.href}
        className="inline-flex h-11 items-center gap-2 self-start rounded-md bg-control/70 px-1.5 text-sm text-ink-tertiary transition-colors hover:bg-control md:h-7"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={17}
          height={17}
          className="size-[17px] rounded-[4px]"
        />
        <span>
          {featuredIn.label}{' '}
          <span className="font-medium text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4" />
      </a>

      <h1 className="mt-3 text-[34px] leading-[1.15] font-bold tracking-[-0.02em] text-ink md:text-[40px] lg:text-[48px]">
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-4">
          <div className={tileClass} aria-hidden="true">
            <span className="w-full bg-control/80 py-px text-center text-[8.5px] leading-[13px] font-semibold tracking-wide text-ink-tertiary uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center text-base leading-none font-medium text-ink">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div>
            <p className="text-[17px] leading-6 font-medium text-ink">
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            </p>
            <p className="text-[15px] leading-6 text-ink-secondary">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className={tileClass} aria-hidden="true">
            <MapPin className="size-5" strokeWidth={1.75} />
          </div>
          <div>
            <p>
              <a
                href={venue.mapUrl}
                target="_blank"
                rel="noreferrer"
                title={venue.address}
                className="group inline-flex min-h-11 items-center gap-1 text-[17px] leading-6 font-medium text-ink md:min-h-0"
              >
                {venue.name}
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 text-ink-tertiary transition-colors group-hover:text-ink"
                />
              </a>
            </p>
            <p className="text-[15px] leading-6 text-ink-secondary">{venue.city}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
