import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeaderDetailsProps {
  featuredIn: EventDetail['featuredIn'];
  title: string;
  schedule: EventDetail['schedule'];
  venue: EventDetail['venue'];
}

export function EventHeaderDetails({
  featuredIn,
  title,
  schedule,
  venue,
}: EventHeaderDetailsProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <a
          href={featuredIn.href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-7 md:px-2.5"
        >
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={16}
            height={16}
            className="size-4 rounded-full object-cover"
          />
          <span>{featuredIn.label}</span>
          <span className="font-semibold text-[var(--text-primary)]">
            {featuredIn.region}
          </span>
          <ChevronRight className="size-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
        </a>

        <h1 className="text-[2rem] leading-[1.12] font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[2.375rem]">
          {title}
        </h1>
      </div>

      <div className="space-y-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center"
          >
            <span className="bg-[var(--surface-control)] py-0.5 text-[9px] leading-none font-bold tracking-wider uppercase text-[var(--text-secondary)]">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-sm leading-none font-bold tabular-nums text-[var(--text-primary)]">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-semibold text-[var(--text-primary)]">
              {schedule.displayDate}
            </p>
            <p className="text-sm leading-snug tabular-nums text-[var(--text-secondary)]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
          >
            <MapPin className="size-[18px]" />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-11 items-center gap-1 text-[15px] leading-snug font-semibold text-[var(--text-primary)] transition-colors hover:text-neutral-700 focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none md:min-h-0"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-4 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
            <p className="text-sm leading-snug text-[var(--text-secondary)]">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
