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
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-black/[0.05] px-2.5 py-1 text-[12.5px] transition-colors hover:bg-black/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 md:min-h-0 md:py-[3px]"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={16}
          height={16}
          className="size-4 rounded-[4px] object-cover"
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

      <h1
        id="event-title"
        className="mt-3 text-[34px] leading-[1.1] font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-[46px]"
      >
        {title}
      </h1>

      <div className="mt-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 flex-col overflow-hidden rounded-[10px] border border-black/[0.09] bg-white text-center"
          >
            <span className="bg-[#eceef1] py-[1px] text-[9px] leading-tight font-semibold tracking-[0.04em] text-[var(--text-secondary)] uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[14.5px] leading-none font-semibold text-[var(--text-primary)]">
              {schedule.dayOfMonth}
            </span>
          </div>

          <div className="min-w-0">
            <p className="text-[15px] leading-[1.3] font-semibold text-[var(--text-primary)]">
              {schedule.displayDate}
            </p>
            <p className="mt-0.5 text-[13.5px] leading-[1.35] text-[var(--text-secondary)]">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-black/[0.09] bg-white/80 text-[var(--text-secondary)]"
          >
            <MapPin className="size-[18px] stroke-[1.75]" />
          </div>

          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-1 text-[15px] leading-[1.3] font-semibold text-[var(--text-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
            >
              <span>{venue.name}</span>
              <ArrowUpRight
                className="size-3.5 text-[var(--text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </a>
            <p className="mt-0.5 text-[13.5px] leading-[1.35] text-[var(--text-secondary)]">
              {venue.city}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
