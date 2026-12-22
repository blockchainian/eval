import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

interface EventHeadingProps {
  event: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>;
}

export function EventHeading({ event }: EventHeadingProps) {
  const { title, featuredIn, schedule, venue } = event;

  return (
    <section aria-labelledby="event-title">
      {/* Featured collection */}
      <a
        href={featuredIn.href}
        className="inline-flex h-11 items-center gap-2 rounded-lg bg-control px-1.5 text-sm font-medium lg:h-[27px]"
      >
        <Image
          src={featuredIn.iconUrl}
          alt=""
          width={18}
          height={18}
          className="size-[18px] rounded"
        />
        <span>
          <span className="font-normal text-tertiary">{featuredIn.label}</span> {featuredIn.region}
        </span>
        <ChevronRight aria-hidden className="size-4 text-tertiary" />
      </a>

      <h1
        id="event-title"
        className="mt-2 text-4xl font-semibold tracking-[-0.035em] lg:tracking-[-0.041em] break-words lg:text-5xl/[55px]"
      >
        {title}
      </h1>

      {/* Schedule */}
      <div className="mt-5 flex items-center gap-4">
        <div
          aria-hidden
          className="size-10 shrink-0 overflow-hidden rounded-lg border border-black/10 text-center text-secondary"
        >
          <div className="bg-black/8 text-[9px]/[15px] font-semibold tracking-wide text-[#50555b]">
            {schedule.monthShort}
          </div>
          <div className="text-base/[23px] font-medium">{schedule.dayOfMonth}</div>
        </div>
        <div className="min-w-0">
          <p className="text-base/6 font-medium">
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          </p>
          <p className="text-sm/[21px] text-secondary">{schedule.displayTimeRange}</p>
        </div>
      </div>

      {/* Venue */}
      <a
        href={venue.mapUrl}
        target="_blank"
        rel="noreferrer"
        title={venue.address}
        className="group mt-3.5 flex w-fit max-w-full items-center gap-4 rounded-lg outline-offset-4"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-black/10 text-secondary">
          <MapPin aria-hidden className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-base/6 font-medium">
            {venue.name}
            <ArrowUpRight aria-hidden className="size-4 text-tertiary group-hover:text-primary" />
          </span>
          <span className="block text-sm/[21px] text-secondary">{venue.city}</span>
        </span>
      </a>
    </section>
  );
}
