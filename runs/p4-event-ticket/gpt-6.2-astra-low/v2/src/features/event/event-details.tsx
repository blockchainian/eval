import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventDetails({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <section className="event-details">
      <a className="featured-pill" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} alt="" width={22} height={22} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={13} aria-hidden />
      </a>
      <h1>{event.title}</h1>
      <div className="event-detail-row">
        <div className="detail-tile date-tile" aria-hidden>
          <span>{schedule.monthShort}</span><b>{schedule.dayOfMonth}</b>
        </div>
        <div><strong>{schedule.displayDate}</strong><p>{schedule.displayTimeRange}</p></div>
      </div>
      <div className="event-detail-row">
        <div className="detail-tile"><MapPin size={20} strokeWidth={1.7} aria-hidden /></div>
        <div><a href={venue.mapUrl} target="_blank" rel="noopener noreferrer">{venue.name}<ArrowUpRight size={14} aria-hidden /></a><p>{venue.city}</p></div>
      </div>
    </section>
  );
}
