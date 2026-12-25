import { ArrowUpRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

interface EventLogisticsProps {
  schedule: EventDetail['schedule'];
  venue: EventDetail['venue'];
}

export function EventLogistics({ schedule, venue }: EventLogisticsProps) {
  return (
    <div className="mt-[19px] flex flex-col gap-3">
      {/* Schedule */}
      <div className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="size-10 shrink-0 overflow-hidden rounded-lg border border-[#e5e6e8] text-center text-[var(--text-secondary)]"
        >
          <div className="bg-[#e5e6e8] text-[9px] leading-[15px] font-semibold tracking-[0.04em]">
            {schedule.monthShort}
          </div>
          <div className="text-base leading-[23px] font-medium">{schedule.dayOfMonth}</div>
        </div>

        <div className="min-w-0">
          <p className="leading-6 font-medium">
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          </p>
          <p className="text-sm leading-[22px] text-[var(--text-secondary)]">
            {schedule.displayTimeRange}
          </p>
        </div>
      </div>

      {/* Venue */}
      <a
        href={venue.mapUrl}
        target="_blank"
        rel="noreferrer"
        title={venue.address}
        className="group flex items-center gap-4 self-start"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#e5e6e8] text-[var(--text-secondary)]">
          <MapPin aria-hidden="true" className="size-5" />
        </span>

        <span className="min-w-0">
          <span className="flex items-center gap-1.5 leading-6 font-medium">
            {venue.name}
            <ArrowUpRight
              aria-hidden="true"
              className="size-3.5 text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)]"
            />
          </span>
          <span className="block text-sm leading-[22px] text-[var(--text-secondary)]">
            {venue.city}
          </span>
        </span>
      </a>
    </div>
  );
}
