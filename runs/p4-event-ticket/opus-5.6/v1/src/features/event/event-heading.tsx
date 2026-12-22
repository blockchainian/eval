import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeadingProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventHeading({ title, featuredIn, schedule, venue }: EventHeadingProps) {
  return (
    <section aria-labelledby="event-title">
      {/* The link is taller than the visible pill on mobile to give it a 44px tap target. */}
      <a
        href={featuredIn.href}
        className="group inline-flex items-center rounded-full focus-ring max-md:min-h-11"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-control py-1 pr-2 pl-1 text-sm transition-colors group-hover:bg-neutral-200 group-active:bg-neutral-300">
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={18}
            height={18}
            className="size-4.5 rounded-full"
          />
          <span>
            <span className="text-ink-muted">{featuredIn.label}</span>{' '}
            <span className="font-medium">{featuredIn.region}</span>
          </span>
          <ChevronRight aria-hidden className="size-3.5 text-ink-muted" />
        </span>
      </a>

      <h1
        id="event-title"
        className="mt-1 text-[2rem] leading-[1.1] font-bold tracking-[-0.03em] text-balance md:mt-3 md:text-4xl lg:text-[2.75rem]"
      >
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-4">
        {/* Schedule */}
        <div className="flex items-center gap-4">
          <div
            aria-hidden
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-neutral-300 text-center tabular-nums"
          >
            <span className="bg-neutral-200 text-[0.625rem] leading-3.5 font-semibold text-ink-muted">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-base leading-none font-medium text-ink-muted">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0 tabular-nums">
            <p className="font-medium">
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            </p>
            <p className="text-sm text-ink-muted">{schedule.displayTimeRange}</p>
          </div>
        </div>

        {/* Venue */}
        <div className="flex items-center gap-4">
          <div
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-ink-muted"
          >
            <MapPin className="size-5" />
          </div>

          <div className="min-w-0">
            <p className="font-medium">
              <a
                href={venue.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-0.5 rounded-sm focus-ring inline-tap-target"
              >
                {venue.name}
                <ArrowUpRight
                  aria-hidden
                  className="size-4 text-ink-muted transition-colors group-hover:text-ink"
                />
              </a>
            </p>
            <p className="text-sm text-ink-muted">{venue.city}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
