import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeaderProps {
  title: string;
  featuredIn: EventDetail['featuredIn'];
  schedule: EventDetail['schedule'];
  venue: EventDetail['venue'];
}

export function EventHeader({ title, featuredIn, schedule, venue }: EventHeaderProps) {
  return (
    <div className="flex flex-col">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg bg-[#eceef0] py-[5px] pr-2.5 pl-[5px] text-[13px] leading-[18px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] md:min-h-7"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="size-[18px] rounded"
        />
        <span>
          {featuredIn.label}{' '}
          <span className="font-semibold text-[var(--text-primary)]">{featuredIn.region}</span>
        </span>
        <ChevronRight className="ml-0.5 size-3.5" aria-hidden />
      </a>

      <h1 className="mt-3 text-[2.125rem] leading-[1.15] font-semibold tracking-[-0.028em] text-[var(--text-primary)] md:mt-2 md:text-[47px] md:leading-[55px]">
        {title}
      </h1>

      <div className="mt-6 flex flex-col gap-3 md:mt-5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-[var(--border-strong)] text-center"
          >
            <span className="bg-[var(--surface-control)] text-[8px] leading-4 font-bold text-[var(--text-secondary)]">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-base leading-none font-medium text-[var(--text-primary)]">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-base leading-[23px] font-medium text-[var(--text-primary)]">
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            </p>
            <p className="text-sm leading-[23px] text-[var(--text-secondary)]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] text-[var(--text-secondary)]"
          >
            <MapPin className="size-[18px]" />
          </div>
          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="group -my-[11px] inline-flex items-center gap-1.5 py-[11px] text-base leading-[23px] font-medium text-[var(--text-primary)] md:my-0 md:py-0"
            >
              {venue.name}
              <ArrowUpRight
                className="size-3.5 text-[var(--text-tertiary)] transition-colors group-hover:text-[var(--text-primary)]"
                aria-hidden
              />
              <span className="sr-only">(opens map in a new tab)</span>
            </a>
            <p className="text-sm leading-[23px] text-[var(--text-secondary)]">{venue.city}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
