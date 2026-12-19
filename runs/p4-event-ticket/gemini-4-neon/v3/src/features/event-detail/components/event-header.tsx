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
    <header className="space-y-4">
      <div>
        <a
          href={featuredIn.href}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
        >
          <Image
            src={featuredIn.iconUrl}
            alt={featuredIn.region}
            width={16}
            height={16}
            className="size-4 shrink-0 rounded-full object-cover"
          />
          <span>{featuredIn.label}</span>
          <span className="font-semibold text-[var(--text-primary)]">
            {featuredIn.region}
          </span>
          <ChevronRight className="size-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
        </a>
      </div>

      <h1 className="text-3xl font-bold tracking-[-0.03em] leading-[1.12] text-[var(--text-primary)] sm:text-[2.375rem]">
        {title}
      </h1>

      <div className="space-y-3 pt-1">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center"
          >
            <span className="bg-[var(--surface-control)] py-0.5 text-[9px] font-bold tracking-wider text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-sm font-bold tabular-nums text-[var(--text-primary)]">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
              {schedule.displayDate}
            </p>
            <p className="text-xs tabular-nums text-[var(--text-secondary)]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
          >
            <MapPin className="size-4" />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 rounded"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
            <p className="text-xs text-[var(--text-secondary)]">{venue.city}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
