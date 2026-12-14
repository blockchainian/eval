import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventHeadingProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventHeading({ title, featuredIn, schedule, venue }: EventHeadingProps) {
  return (
    <header className="flex flex-col">
      <a
        href={featuredIn.href}
        className="inline-flex h-7 items-center gap-2 self-start rounded-lg bg-black/[0.03] pr-2 pl-1 text-[13px] outline-none hover:bg-black/[0.06] focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:h-11 max-md:pr-3 max-md:pl-2"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="size-[18px] rounded"
        />
        <span>
          <span className="text-ink-tertiary">{featuredIn.label}</span>{' '}
          <span className="font-medium text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 text-ink-tertiary" />
      </a>

      <h1 className="mt-3 text-[32px] leading-[1.15] font-bold tracking-[-0.02em] text-ink [overflow-wrap:anywhere] sm:text-[40px] lg:text-[44px]">
        {title}
      </h1>

      <div className="mt-6 flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <div
            aria-hidden
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-hairline text-center"
          >
            <span className="bg-black/[0.04] text-[9px] leading-[14px] font-semibold tracking-wide text-ink-secondary uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-base leading-none font-medium text-ink">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[15.5px] leading-6 font-medium text-ink">
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            </p>
            <p className="text-[13.5px] leading-5 text-ink-secondary">{schedule.displayTimeRange}</p>
          </div>
        </div>

        <a
          href={venue.mapUrl}
          target="_blank"
          rel="noreferrer"
          className="group -m-1 flex items-center gap-4 rounded-xl p-1 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
        >
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-hairline text-ink-secondary"
          >
            <MapPin className="size-5" strokeWidth={1.75} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1 text-[15.5px] leading-6 font-medium text-ink">
              {venue.name}
              <ArrowUpRight
                aria-hidden
                className="size-4 text-ink-tertiary transition-colors group-hover:text-ink motion-reduce:transition-none"
              />
            </span>
            <span className="block text-[13.5px] leading-5 text-ink-secondary">{venue.city}</span>
            <span className="sr-only">, {venue.address} (opens map in a new tab)</span>
          </span>
        </a>
      </div>
    </header>
  );
}
