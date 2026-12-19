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
    <section aria-labelledby="event-title">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#e9eaee] px-2.5 py-1 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[#e1e3e8] md:min-h-0"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={16}
          height={16}
          className="size-4 rounded-[4px] object-cover"
        />
        <span>{featuredIn.label}</span>
        <span className="font-semibold text-[var(--text-primary)]">
          {featuredIn.region}
        </span>
        <ChevronRight className="size-3.5 text-[var(--text-tertiary)]" aria-hidden="true" />
      </a>

      <h1
        id="event-title"
        className="mt-2.5 text-[32px] font-bold leading-[1.1] tracking-[-0.025em] text-[var(--text-primary)] sm:text-[40px]"
      >
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-black/[0.08] bg-white/85"
          >
            <span className="w-full bg-[#eceef1] py-[2px] text-center text-[9px] font-bold tracking-wider text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] font-semibold leading-none text-[var(--text-primary)]">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold leading-snug text-[var(--text-primary)]">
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
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.08] bg-white/85 text-[var(--text-secondary)]"
          >
            <MapPin className="size-4" />
          </div>
          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold leading-snug text-[var(--text-primary)] hover:underline md:min-h-0"
            >
              <span>{venue.name}</span>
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
