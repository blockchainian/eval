import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import type { EventDetail } from '@/types/event';

type EventSummaryProps = Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;

export function EventSummary({ title, featuredIn, schedule, venue }: EventSummaryProps) {
  return (
    <div className="flex flex-col gap-4">
      <a
        href={featuredIn.href}
        className="inline-flex min-h-8 w-fit items-center gap-1.5 rounded-full border border-line bg-card py-1 pr-2.5 pl-1 text-sm transition-colors hover:bg-elevated max-md:min-h-11"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={22}
          height={22}
          className="size-[22px] rounded-full object-cover"
        />
        <span className="text-fg-secondary">{featuredIn.label}</span>
        <span className="font-medium text-fg">{featuredIn.region}</span>
        <ChevronRight className="size-3.5 text-fg-secondary" aria-hidden="true" />
      </a>

      <h1 className="text-[2rem] leading-[1.1] font-bold tracking-[-0.025em] text-balance text-fg md:text-[2.5rem]">
        {title}
      </h1>

      <div className="flex flex-col gap-3">
        <InfoRow
          tile={
            <span className="flex size-10 flex-col overflow-hidden rounded-lg border border-line bg-elevated text-center tabular-nums">
              <span className="bg-control py-px text-[9px] leading-[13px] font-semibold tracking-wide text-fg-secondary uppercase">
                {schedule.monthShort}
              </span>
              <span className="flex flex-1 items-center justify-center text-base leading-none font-semibold text-fg">
                {schedule.dayOfMonth}
              </span>
            </span>
          }
        >
          <p className="font-semibold text-fg tabular-nums">{schedule.displayDate}</p>
          <p className="text-sm text-fg-secondary tabular-nums">{schedule.displayTimeRange}</p>
        </InfoRow>

        <InfoRow
          tile={
            <span className="flex size-10 items-center justify-center rounded-lg border border-line bg-elevated text-fg-secondary">
              <MapPin className="size-5" aria-hidden="true" />
            </span>
          }
        >
          <a
            href={venue.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-fg decoration-fg/30 underline-offset-4 hover:underline max-md:-my-3 max-md:py-3"
          >
            {venue.name}
            <ArrowUpRight className="size-4 text-fg-secondary" aria-hidden="true" />
            <span className="sr-only">(opens map in a new tab)</span>
          </a>
          <p className="text-sm text-fg-secondary">{venue.city}</p>
        </InfoRow>
      </div>
    </div>
  );
}

function InfoRow({ tile, children }: { tile: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {tile}
      <div className="min-w-0 leading-snug">{children}</div>
    </div>
  );
}
