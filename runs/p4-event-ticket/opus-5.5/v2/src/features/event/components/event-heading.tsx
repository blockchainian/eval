import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeadingProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventHeading({ title, featuredIn, schedule, venue }: EventHeadingProps) {
  return (
    <div className="space-y-5">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-control/70 py-1 pr-2.5 pl-1.5 text-sm text-ink-secondary ring-1 ring-hairline transition-colors hover:bg-control hover:text-ink md:min-h-8"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={20}
          height={20}
          className="size-5 rounded-full object-cover"
        />
        <span>
          {featuredIn.label} <span className="font-semibold text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight className="size-3.5" aria-hidden />
      </a>

      <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.025em] text-balance text-ink md:text-[2.5rem]">
        {title}
      </h1>

      <ul className="space-y-3">
        <li className="flex items-center gap-3">
          <div
            aria-hidden
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg bg-card text-center ring-1 ring-hairline"
          >
            <span className="bg-control py-px text-[9px] leading-[13px] font-semibold tracking-wide text-ink-secondary uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-base leading-none font-semibold text-ink tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-ink tabular-nums">
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            </p>
            <p className="text-sm text-ink-secondary tabular-nums">{schedule.displayTimeRange}</p>
          </div>
        </li>
        <li className="flex items-center gap-3">
          <div
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-ink-secondary ring-1 ring-hairline"
          >
            <MapPin className="size-5" />
          </div>
          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 font-semibold text-ink transition-colors hover:text-neutral-700 max-md:min-h-11"
            >
              {venue.name}
              <ArrowUpRight
                className="size-4 text-ink-secondary transition-transform duration-150 group-hover:translate-x-px group-hover:-translate-y-px"
                aria-hidden
              />
              <span className="sr-only">(open map in a new tab)</span>
            </a>
            <p className="text-sm text-ink-secondary">{venue.city}</p>
          </div>
        </li>
      </ul>
    </div>
  );
}
