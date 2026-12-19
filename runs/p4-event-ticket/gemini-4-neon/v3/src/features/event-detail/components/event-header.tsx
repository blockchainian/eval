import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeaderProps {
  title: string;
  featuredIn: EventDetail['featuredIn'];
  schedule: EventDetail['schedule'];
  venue: EventDetail['venue'];
}

export function EventHeader({
  title,
  featuredIn,
  schedule,
  venue,
}: EventHeaderProps) {
  return (
    <div className="space-y-4">
      <div>
        <a
          href={featuredIn.href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1.5 text-xs transition-colors hover:bg-[var(--surface-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0 md:px-2.5 md:py-1"
        >
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={16}
            height={16}
            className="size-4 shrink-0 rounded-full object-cover"
          />
          <span className="text-[var(--text-secondary)]">
            {featuredIn.label}
          </span>
          <span className="font-semibold text-[var(--text-primary)]">
            {featuredIn.region}
          </span>
          <ChevronRight
            className="size-3.5 text-[var(--text-tertiary)]"
            aria-hidden="true"
          />
        </a>
      </div>

      <h1 className="text-[1.875rem] leading-[1.12] font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[2.25rem] lg:text-[2.5rem]">
        {title}
      </h1>

      <div className="space-y-3 pt-1">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]"
          >
            <span className="bg-[var(--surface-control)] py-0.5 text-center text-[10px] leading-tight font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-sm leading-none font-semibold text-[var(--text-primary)] tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-semibold text-[var(--text-primary)] tabular-nums">
              {schedule.displayDate}
            </p>
            <p className="text-sm text-[var(--text-secondary)] tabular-nums">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
          >
            <MapPin className="size-[18px]" />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-11 items-center gap-1 rounded-md text-[15px] leading-snug font-semibold text-[var(--text-primary)] transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:min-h-0"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
            <p className="text-sm text-[var(--text-secondary)]">{venue.city}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
