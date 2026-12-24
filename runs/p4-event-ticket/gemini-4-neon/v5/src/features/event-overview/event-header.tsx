import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeaderProps {
  event: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;
}

export function EventHeader({ event }: EventHeaderProps) {
  return (
    <header>
      <a
        href={event.featuredIn.href}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:min-h-7"
      >
        <Image
          src={event.featuredIn.iconUrl}
          alt=""
          width={16}
          height={16}
          className="size-4 shrink-0 rounded-full object-cover"
        />
        <span>
          {event.featuredIn.label}{' '}
          <strong className="font-semibold text-[var(--text-primary)]">
            {event.featuredIn.region}
          </strong>
        </span>
        <ChevronRight
          className="size-3.5 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </a>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
        {event.title}
      </h1>

      <div className="mt-5 space-y-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center"
          >
            <span className="bg-[var(--surface-control)] py-0.5 text-[10px] font-semibold leading-tight tracking-wider text-[var(--text-secondary)] uppercase">
              {event.schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-sm font-semibold text-[var(--text-primary)] tabular-nums">
              {event.schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {event.schedule.displayDate}
            </p>
            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
              {event.schedule.displayTimeRange}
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
              href={event.venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:text-neutral-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:min-h-0"
            >
              <span>{event.venue.name}</span>
              <ArrowUpRight
                className="size-3.5 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            </a>
            <p className="text-xs text-[var(--text-secondary)]">
              {event.venue.city}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
