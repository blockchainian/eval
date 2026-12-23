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
    <section aria-label="Event summary" className="space-y-4">
      {/* Featured region badge */}
      <div>
        <a
          href={featuredIn.href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-[13px] transition-colors hover:bg-[var(--surface-elevated)] md:min-h-7 md:px-2.5 md:py-0.5"
        >
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={16}
            height={16}
            sizes="16px"
            className="size-4 shrink-0 rounded-full object-cover"
          />
          <span className="text-[var(--text-secondary)]">{featuredIn.label}</span>
          <span className="font-medium text-[var(--text-primary)]">
            {featuredIn.region}
          </span>
          <ChevronRight
            className="size-3.5 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
        </a>
      </div>

      {/* Event title */}
      <h1 className="text-[30px] leading-[1.12] font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[36px] lg:text-[42px]">
        {title}
      </h1>

      {/* Schedule and venue metadata rows */}
      <div className="space-y-3 pt-1">
        {/* Schedule row */}
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center"
          >
            <span className="bg-[var(--surface-control)] py-0.5 text-[9px] leading-tight font-semibold tracking-wider text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold tabular-nums text-[var(--text-primary)]">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-semibold text-[var(--text-primary)] tabular-nums">
              {schedule.displayDate}
            </p>
            <p className="text-[13px] leading-snug text-[var(--text-secondary)] tabular-nums">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        {/* Venue row */}
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
          >
            <MapPin className="size-[18px]" />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[15px] leading-snug font-semibold text-[var(--text-primary)] transition-colors hover:text-neutral-700"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            </a>
            <p className="text-[13px] leading-snug text-[var(--text-secondary)]">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
