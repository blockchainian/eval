import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventHeading({ title, featuredIn, schedule, venue }: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>) {
  return (
    <section aria-labelledby="event-title">
      <a id="featured-singapore" href={featuredIn.href} className="inline-flex items-center gap-2 rounded-lg bg-black/[.025] px-1.5 text-sm text-[var(--text-secondary)] min-h-11 md:min-h-7">
        <Image src={featuredIn.iconUrl} width={18} height={18} alt="" className="rounded" />
        <span>{featuredIn.label} <strong className="font-semibold text-[var(--text-primary)]">{featuredIn.region}</strong></span>
        <ChevronRight size={14} aria-hidden />
      </a>

      <h1 id="event-title" className="mt-2.5 mb-5 text-[clamp(2rem,4.8vw,3rem)] leading-[1.15] font-bold tracking-[-.035em]">
        {title}
      </h1>

      <div className="flex items-center gap-4">
        <div aria-hidden className="grid size-10 shrink-0 grid-rows-[15px_1fr] overflow-hidden rounded-lg border border-black/8 text-center font-semibold text-[var(--text-secondary)]">
          <span className="bg-black/5 text-[9px] leading-[15px]">{schedule.monthShort}</span>
          <span>{schedule.dayOfMonth}</span>
        </div>
        <div>
          <p className="font-semibold"><time dateTime={schedule.startAt}>{schedule.displayDate}</time></p>
          <p className="text-sm text-[var(--text-secondary)]">{schedule.displayTimeRange}</p>
        </div>
      </div>

      <a href={venue.mapUrl} className="mt-4 flex min-h-11 w-fit items-center gap-4 md:min-h-10">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-black/8 text-[var(--text-secondary)]"><MapPin size={22} aria-hidden /></span>
        <span>
          <span className="flex items-center gap-1.5 font-semibold">{venue.name}<ArrowUpRight size={14} aria-hidden className="text-[var(--text-secondary)]" /></span>
          <span className="block text-sm text-[var(--text-secondary)]">{venue.city}</span>
        </span>
      </a>
    </section>
  );
}
