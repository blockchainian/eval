import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { cn } from '@/utils/cn';

type EventSummaryProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'> & {
  className?: string;
};

const tileClassName =
  'flex size-10 shrink-0 flex-col overflow-hidden rounded-lg border border-hairline bg-card';

export function EventSummary({ title, featuredIn, schedule, venue, className }: EventSummaryProps) {
  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <a
        href={featuredIn.href}
        className="inline-flex min-h-8 w-fit items-center gap-1.5 rounded-full border border-hairline bg-card py-1 pr-2.5 pl-1 text-sm text-ink-secondary transition-colors hover:bg-control max-md:min-h-11"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={22}
          height={22}
          className="size-[22px] rounded-full"
        />
        <span>{featuredIn.label}</span>
        <span className="font-semibold text-ink">{featuredIn.region}</span>
        <ChevronRight aria-hidden className="size-4" />
      </a>

      <h1 className="text-[32px] leading-[1.1] font-bold tracking-[-0.025em] text-balance text-ink md:text-[40px]">
        {title}
      </h1>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div aria-hidden className={tileClassName}>
            <span className="bg-control py-px text-center text-[9px] leading-3 font-semibold tracking-wide text-ink-secondary uppercase">
              {schedule.monthShort}
            </span>
            <span className="flex flex-1 items-center justify-center text-[15px] leading-none font-semibold text-ink tabular-nums">
              {schedule.dayOfMonth}
            </span>
          </div>
          <div className="flex min-w-0 flex-col">
            <p className="font-semibold text-ink tabular-nums">
              <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            </p>
            <p className="text-sm text-ink-secondary tabular-nums">{schedule.displayTimeRange}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div aria-hidden className={cn(tileClassName, 'items-center justify-center text-ink-secondary')}>
            <MapPin className="size-5" />
          </div>
          <div className="flex min-w-0 flex-col">
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex w-fit items-center gap-0.5 font-semibold text-ink hover:underline max-md:min-h-11"
            >
              {venue.name}
              <span className="sr-only"> (opens map in a new tab)</span>
              <ArrowUpRight
                aria-hidden
                className="size-4 text-ink-secondary transition-transform group-hover:-translate-y-px group-hover:translate-x-px"
              />
            </a>
            <p className="text-sm text-ink-secondary">{venue.city}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
