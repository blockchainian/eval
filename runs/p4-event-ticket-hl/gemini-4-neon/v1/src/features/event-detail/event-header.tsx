import Image from 'next/image';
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
    <section aria-labelledby="event-title">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-black/[0.045] px-2.5 py-1 text-[12.5px] transition-colors hover:bg-black/[0.075] md:min-h-0"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="size-[18px] rounded-[4px] object-cover"
          aria-hidden="true"
        />
        <span className="text-[var(--text-secondary)]">{featuredIn.label}</span>
        <span className="font-semibold text-[var(--text-primary)]">
          {featuredIn.region}
        </span>
        <ChevronRight
          className="size-3.5 text-[var(--text-tertiary)]"
          aria-hidden="true"
        />
      </a>

      <h1
        id="event-title"
        className="mt-3 text-[34px] leading-[1.08] font-bold tracking-[-0.028em] text-[var(--text-primary)] sm:text-[42px] lg:text-[46px]"
      >
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-[var(--border-subtle)] bg-white/80 text-center"
            aria-hidden="true"
          >
            <span className="bg-black/[0.04] py-[2px] text-[9px] font-bold tracking-wider uppercase text-[var(--text-secondary)]">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold text-[var(--text-primary)]">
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
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border-subtle)] bg-white/80 text-[var(--text-secondary)]"
            aria-hidden="true"
          >
            <MapPin className="size-[18px]" />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[15px] leading-snug font-semibold text-[var(--text-primary)] hover:underline"
            >
              {venue.name}
              <ArrowUpRight
                className="size-3.5 text-[var(--text-tertiary)]"
                aria-hidden="true"
              />
            </a>
            <p className="text-[13.5px] leading-snug text-[var(--text-secondary)]">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
