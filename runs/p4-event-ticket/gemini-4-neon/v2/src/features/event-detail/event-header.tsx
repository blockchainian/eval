import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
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
    <section aria-labelledby="event-title" className="flex flex-col gap-5">
      <div className="flex flex-col items-start gap-3">
        <Link
          href={featuredIn.href}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)] md:min-h-7 md:px-2.5"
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
          <ChevronRight
            className="size-3.5 text-[var(--text-tertiary)]"
            aria-hidden="true"
          />
        </Link>

        <h1
          id="event-title"
          className="text-3xl font-bold tracking-[-0.03em] text-[var(--text-primary)] sm:text-[2.25rem] sm:leading-[1.12]"
        >
          {title}
        </h1>
      </div>

      <div className="flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center"
          >
            <span className="flex h-[15px] items-center justify-center bg-[var(--surface-control)] text-[9px] font-bold tracking-[0.06em] text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-snug text-[var(--text-primary)] tabular-nums">
              {schedule.displayDate}
            </p>
            <p className="text-sm leading-snug text-[var(--text-secondary)] tabular-nums">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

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
              className="group inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold leading-snug text-[var(--text-primary)] transition-colors hover:text-neutral-700 md:min-h-0"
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
    </section>
  );
}
