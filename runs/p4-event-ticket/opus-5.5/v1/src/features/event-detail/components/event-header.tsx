import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeaderProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventHeader({ title, featuredIn, schedule, venue }: EventHeaderProps) {
  return (
    <header className="flex flex-col gap-4">
      <a
        href={featuredIn.href}
        className="-my-1.5 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-full py-1.5 text-sm text-ink-secondary outline-none focus-visible:ring-2 focus-visible:ring-ink/30 md:min-h-0"
      >
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-hairline bg-elevated/70 py-0.5 pr-2 pl-0.5 transition-colors hover:bg-elevated">
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={24}
            height={24}
            className="size-6 rounded-full"
          />
          <span>
            {featuredIn.label} <span className="font-semibold text-ink">{featuredIn.region}</span>
          </span>
          <ChevronRight aria-hidden className="size-3.5 text-ink-tertiary" />
        </span>
      </a>

      <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.025em] text-balance text-ink md:text-[2.25rem] lg:text-[2.5rem]">
        {title}
      </h1>

      <dl className="flex flex-col gap-3">
        <div className="flex items-center gap-3.5">
          <dt className="sr-only">Date and time</dt>
          <div
            aria-hidden
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-hairline bg-elevated text-center"
          >
            <span className="bg-control py-px text-[9px] leading-3 font-semibold tracking-wider text-ink-secondary">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>
          <dd className="min-w-0">
            <p className="text-[15px] font-medium text-ink tabular-nums">{schedule.displayDate}</p>
            <p className="text-sm text-ink-secondary tabular-nums">{schedule.displayTimeRange}</p>
          </dd>
        </div>

        <div className="flex items-center gap-3.5">
          <dt className="sr-only">Location</dt>
          <div
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-hairline bg-elevated text-ink-secondary"
          >
            <MapPin className="size-[18px]" />
          </div>
          <dd className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] md:after:hidden inline-flex items-center gap-1 text-[15px] font-medium text-ink outline-none hover:underline hover:decoration-ink/30 hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ink/30"
            >
              {venue.name}
              <ArrowUpRight
                aria-hidden
                className="size-3.5 text-ink-tertiary transition-transform group-hover:translate-x-px group-hover:-translate-y-px"
              />
              <span className="sr-only">(opens map in a new tab)</span>
            </a>
            <p className="text-sm text-ink-secondary">{venue.city}</p>
          </dd>
        </div>
      </dl>
    </header>
  );
}
