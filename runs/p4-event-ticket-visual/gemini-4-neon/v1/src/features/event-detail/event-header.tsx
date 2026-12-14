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
    <section aria-label="Event overview">
      <a
        href={featuredIn.href}
        className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.045] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-black/[0.07]"
      >
        <span className="relative size-4 shrink-0 overflow-hidden rounded-[4px]">
          <Image
            src={featuredIn.iconUrl}
            alt={featuredIn.region}
            width={16}
            height={16}
            className="size-full object-cover"
          />
        </span>
        <span>
          {featuredIn.label}{' '}
          <span className="font-semibold text-[var(--text-primary)]">
            {featuredIn.region}
          </span>
        </span>
        <ChevronRight
          className="size-3.5 text-[var(--text-tertiary)]"
          aria-hidden="true"
        />
      </a>

      <h1 className="mt-3 text-[32px] leading-[1.12] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[40px] lg:text-[44px]">
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-white/80"
          >
            <span className="w-full bg-black/[0.04] py-0.5 text-center text-[9px] font-bold tracking-wider text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="py-0.5 text-[14px] leading-none font-semibold text-[var(--text-primary)] tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-semibold text-[var(--text-primary)]">
              {schedule.displayDate}
            </p>
            <p className="text-[13.5px] leading-snug text-[var(--text-secondary)]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-white/80 text-[var(--text-secondary)]"
          >
            <MapPin className="size-[18px]" />
          </div>

          <a
            href={venue.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group min-w-0 rounded-lg py-0.5"
          >
            <p className="inline-flex items-center gap-1 text-[15px] leading-snug font-semibold text-[var(--text-primary)] group-hover:underline">
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-3.5 shrink-0 text-[var(--text-tertiary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </p>
            <p className="text-[13.5px] leading-snug text-[var(--text-secondary)]">
              {venue.city}
            </p>
          </a>
        </div>
      </div>
    </section>
  );
}
