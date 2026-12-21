import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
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
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-start gap-3">
        <Link
          href={featuredIn.href}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/90 px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
        >
          <Image
            src={featuredIn.iconUrl}
            alt=""
            width={16}
            height={16}
            sizes="16px"
            className="size-4 shrink-0 rounded-full object-cover"
          />
          <span>
            {featuredIn.label}{' '}
            <strong className="font-semibold text-[var(--text-primary)]">
              {featuredIn.region}
            </strong>
          </span>
          <ChevronRight className="size-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
        </Link>

        <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
          {title}
        </h1>
      </div>

      <div className="flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center"
          >
            <span className="bg-[var(--surface-control)] py-0.5 text-[10px] font-semibold tracking-wide text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-sm font-semibold tabular-nums text-[var(--text-primary)]">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-primary)] sm:text-[15px]">
              {schedule.displayDate}
            </p>
            <p className="text-sm tabular-nums text-[var(--text-secondary)]">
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
              className="group inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 sm:text-[15px]"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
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
