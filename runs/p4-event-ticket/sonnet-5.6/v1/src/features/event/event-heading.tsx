import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventHeading({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <section className="flex flex-col items-start gap-4">
      {/* Featured badge */}
      <a
        href={featuredIn.href}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] py-1 pr-2.5 pl-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] motion-reduce:transition-none md:min-h-7"
      >
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} className="rounded-full" />
        <span>{featuredIn.label}</span>
        <span className="font-semibold text-[var(--text-primary)]">{featuredIn.region}</span>
        <ChevronRight aria-hidden="true" className="size-3.5" />
      </a>

      <h1 className="text-3xl font-bold tracking-tight break-words text-[var(--text-primary)] md:text-4xl">
        {event.title}
      </h1>

      {/* Schedule row */}
      <div className="flex items-center gap-3 tabular-nums">
        <div
          aria-hidden="true"
          className="flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-center"
        >
          <span className="bg-[var(--surface-control)] text-[10px] leading-4 font-semibold text-[var(--text-secondary)] uppercase">
            {schedule.monthShort}
          </span>
          <span className="text-sm leading-[22px] font-semibold">{schedule.dayOfMonth}</span>
        </div>
        <div className="min-w-0">
          <p className="text-base font-medium">{schedule.displayDate}</p>
          <p className="text-sm text-[var(--text-secondary)]">{schedule.displayTimeRange}</p>
        </div>
      </div>

      {/* Venue row */}
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
        >
          <MapPin className="size-5" />
        </div>
        <div className="min-w-0">
          <a
            href={venue.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 min-w-11 items-center gap-1 text-base font-medium underline-offset-4 hover:underline md:min-h-0"
          >
            {venue.name}
            <ArrowUpRight aria-hidden="true" className="size-4 text-[var(--text-secondary)]" />
          </a>
          <p className="text-sm text-[var(--text-secondary)]">{venue.city}</p>
        </div>
      </div>
    </section>
  );
}
