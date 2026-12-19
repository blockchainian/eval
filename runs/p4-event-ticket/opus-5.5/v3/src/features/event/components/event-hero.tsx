import { ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { cn } from '@/utils/cn';

type EventHeroProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

const tileClassName =
  'flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-line bg-elevated';

export function EventHero({ title, featuredIn, schedule, venue }: EventHeroProps) {
  return (
    <div className="flex flex-col gap-4">
      <a
        href={featuredIn.href}
        className="inline-flex h-7 items-center gap-1.5 self-start rounded-full border border-line bg-card py-0.5 pr-2 pl-1 text-xs text-ink-secondary transition-colors hover:bg-control hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/20 focus-visible:outline-none max-md:min-h-11 max-md:pr-3 max-md:pl-2"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="size-[18px] shrink-0 rounded-full"
        />
        <span>
          {featuredIn.label} <span className="font-medium text-ink">{featuredIn.region}</span>
        </span>
        <ChevronRight aria-hidden className="size-3.5 text-ink-tertiary" />
      </a>

      <h1 className="text-[2rem] leading-[1.1] font-bold tracking-tight text-balance text-ink md:text-4xl lg:text-[2.75rem] lg:tracking-[-0.025em]">
        {title}
      </h1>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div aria-hidden className={tileClassName}>
            <span className="flex h-3.5 items-center justify-center bg-control text-[9px] leading-none font-semibold tracking-wide text-ink-secondary uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-base leading-none font-semibold text-ink tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-[15px] leading-snug font-semibold text-ink tabular-nums">
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            </p>
            <p className="text-sm leading-snug text-ink-secondary tabular-nums">
              {schedule.displayTimeRange}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div aria-hidden className={cn(tileClassName, 'items-center justify-center')}>
            <MapPin className="size-4 text-ink-secondary" />
          </div>
          <div className="min-w-0">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-sm text-[15px] leading-snug font-semibold text-ink transition-colors hover:text-ink-secondary focus-visible:ring-2 focus-visible:ring-ink/20 focus-visible:outline-none max-md:min-h-11"
            >
              {venue.name}
              <span aria-hidden className="text-ink-secondary">
                ↗
              </span>
              <span className="sr-only">(opens map in a new tab)</span>
            </a>
            <p className="text-sm leading-snug text-ink-secondary">{venue.city}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
