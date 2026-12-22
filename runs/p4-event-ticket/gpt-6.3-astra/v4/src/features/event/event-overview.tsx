import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventOverview({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;
  const tile = 'flex size-10 shrink-0 flex-col items-center justify-center overflow-hidden rounded-[10px] border border-(--border-subtle) bg-white/50';

  return (
    <header>
      <a href={featuredIn.href} className="inline-flex min-h-11 items-center md:min-h-0">
        <span className="inline-flex items-center gap-1 rounded-full border border-(--border-subtle) bg-white/50 py-1 pr-2 pl-1 text-[13px] font-medium text-(--text-secondary) transition-colors hover:bg-white active:bg-black/5">
          <Image src={featuredIn.iconUrl} alt="" width={20} height={20} className="mr-1 rounded-full" />
          {featuredIn.label} <strong className="font-semibold text-(--text-primary)">{featuredIn.region}</strong>
          <ChevronRight size={14} />
        </span>
      </a>

      <h1 className="mt-3 mb-6 text-[clamp(2.1rem,5vw,3rem)] leading-[1.06] font-bold tracking-[-0.048em] text-balance">
        {event.title}
      </h1>

      <div className="flex items-center gap-3">
        <div className={tile} aria-hidden="true">
          <span className="w-full bg-black/6 text-center text-[10px] leading-3.5 font-bold text-(--text-secondary)">{schedule.monthShort}</span>
          <span className="font-semibold">{schedule.dayOfMonth}</span>
        </div>
        <div>
          <time dateTime={schedule.startAt} className="font-semibold">{schedule.displayDate}</time>
          <p className="text-sm text-(--text-secondary)">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <a href={venue.mapUrl} target="_blank" rel="noopener noreferrer" className="group mt-4 flex min-h-11 w-fit items-center gap-3">
        <span className={tile}><MapPin size={21} className="text-(--text-secondary)" /></span>
        <div>
          <span className="flex items-center gap-1 font-semibold group-hover:underline">
            {venue.name} <ArrowUpRight size={15} />
          </span>
          <p className="text-sm text-(--text-secondary)">{venue.city}</p>
        </div>
      </a>
    </header>
  );
}
