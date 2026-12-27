import { ArrowUpRight, ChevronRight } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import type { EventDetail } from '@/types/event';

interface EventOverviewProps {
  event: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;
}

export function EventOverview({ event }: EventOverviewProps) {
  const { featuredIn, schedule, venue } = event;

  return (
    <div className="flex flex-col items-start tracking-tight">
      <a
        href={featuredIn.href}
        className="inline-flex h-11 items-center rounded-lg bg-badge pr-[5px] pl-[5px] text-sm tracking-[-0.015em] transition-colors hover:bg-subtle md:h-[27px]"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="mr-2 rounded"
        />
        <span className="text-tertiary">{featuredIn.label}</span>
        <span className="ml-1 font-medium text-primary">{featuredIn.region}</span>
        <ChevronRight aria-hidden size={18} className="ml-0.5 text-icon-muted" />
      </a>

      <h1 className="mt-2 text-[32px]/[38px] font-semibold tracking-[-0.045em] text-balance text-primary md:text-[48px]/[55px] md:text-wrap">
        {event.title}
      </h1>

      <div className="mt-6 flex flex-col gap-[18px]">
        <EventFactRow
          tile={
            <>
              <span className="flex h-[15px] w-full items-center justify-center bg-subtle text-[9px] font-semibold tracking-normal">
                {schedule.monthShort}
              </span>
              <span className="flex flex-1 items-center text-base font-medium">
                {schedule.dayOfMonth}
              </span>
            </>
          }
          primaryLine={<time dateTime={schedule.startAt}>{schedule.displayDate}</time>}
          secondaryLine={schedule.displayTimeRange}
        />

        <EventFactRow
          tile={<VenuePinIcon />}
          primaryLine={
            <a
              href={venue.mapUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 max-md:-my-3 max-md:py-3"
            >
              {venue.name}
              <ArrowUpRight aria-hidden size={16} className="text-icon-muted" />
            </a>
          }
          secondaryLine={venue.city}
        />
      </div>
    </div>
  );
}

interface EventFactRowProps {
  tile: ReactNode;
  primaryLine: ReactNode;
  secondaryLine: string;
}

function EventFactRow({ tile, primaryLine, secondaryLine }: EventFactRowProps) {
  return (
    <div className="flex gap-4">
      <div
        aria-hidden
        className="flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-subtle text-secondary"
      >
        {tile}
      </div>

      <div className="-mt-px -mb-[3px] flex min-w-0 flex-col gap-1">
        <p className="text-base/5 font-medium text-primary">{primaryLine}</p>
        <p className="text-sm/5 tracking-[-0.01em] text-secondary">{secondaryLine}</p>
      </div>
    </div>
  );
}

function VenuePinIcon() {
  return (
    <svg
      aria-hidden
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
    >
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx={12} cy={10} r={2.1} />
    </svg>
  );
}
