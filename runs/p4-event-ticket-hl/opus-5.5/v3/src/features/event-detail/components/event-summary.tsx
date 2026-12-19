import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

type EventSummaryProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventSummary({ title, featuredIn, schedule, venue }: EventSummaryProps) {
  return (
    <header className="flex flex-col items-start">
      <a
        href={featuredIn.href}
        className="tap-target inline-flex h-[27px] items-center gap-2 rounded-lg bg-[#eceef0] py-1 pr-2 pl-1 text-[13px] font-medium text-ink-tertiary transition-colors outline-none hover:bg-[#e6e8eb] focus-visible:ring-2 focus-visible:ring-neutral-900/20"
      >
        <Image src={featuredIn.iconUrl} alt="" width={20} height={20} className="size-5 rounded-[5px]" />
        <span>
          {featuredIn.label} <span className="text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight className="size-4" aria-hidden />
      </a>

      <h1 className="mt-3 text-[34px] leading-[1.12] font-semibold tracking-[-0.03em] text-ink md:mt-2 md:text-[48px] md:leading-[1.1]">
        {title}
      </h1>

      <dl className="mt-5 flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <dt className="sr-only">Date and time</dt>
          <div
            aria-hidden
            className="flex h-10 w-10 shrink-0 flex-col overflow-hidden rounded-lg border border-subtle text-center"
          >
            <span className="bg-[#e4e6e7] text-[9px] leading-[14px] font-semibold text-ink-secondary">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center bg-[#f3f3f5] text-base leading-none font-medium text-ink-secondary">
              {schedule.dayOfMonth}
            </span>
          </div>
          <dd className="flex flex-col">
            <time dateTime={schedule.startAt} className="text-base leading-5 font-medium tracking-[-0.01em] text-ink">
              {schedule.displayDate}
            </time>
            <span className="text-sm leading-5 text-ink-secondary">{schedule.displayTimeRange}</span>
          </dd>
        </div>

        <div className="flex items-center gap-4">
          <dt className="sr-only">Venue</dt>
          <div
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-subtle bg-[#f3f3f5] text-ink-secondary"
          >
            <MapPin className="size-5" />
          </div>
          <dd className="flex flex-col">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="tap-target inline-flex items-center gap-1.5 self-start rounded text-base leading-5 font-medium tracking-[-0.01em] text-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-neutral-900/20"
            >
              {venue.name}
              <ArrowUpRight className="size-4 text-ink-tertiary" aria-hidden />
              <span className="sr-only">(opens map in a new tab)</span>
            </a>
            <span className="text-sm leading-5 text-ink-secondary">{venue.city}</span>
          </dd>
        </div>
      </dl>
    </header>
  );
}
