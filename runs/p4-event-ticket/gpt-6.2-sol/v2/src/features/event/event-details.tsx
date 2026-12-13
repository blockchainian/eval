import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function EventDetails({ featuredIn, schedule, title, venue }: Pick<EventDetail, 'featuredIn' | 'schedule' | 'title' | 'venue'>) {
  return (
    <section className="event-details" aria-labelledby="event-title">
      <a className="featured-badge" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={13} />
      </a>
      <h1 id="event-title">{title}</h1>
      <div className="event-facts">
        <div className="event-fact" id="calendar">
          <time className="fact-tile date-tile" dateTime={schedule.startAt} aria-hidden="true">
            <span>{schedule.monthShort}</span>
            <strong>{schedule.dayOfMonth}</strong>
          </time>
          <div>
            <time className="fact-title" dateTime={schedule.startAt}>{schedule.displayDate}</time>
            <p className="fact-caption">{schedule.displayTimeRange}</p>
          </div>
        </div>
        <div className="event-fact" id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}>
          <div className="fact-tile"><MapPin size={21} aria-hidden="true" /></div>
          <div>
            <a className="fact-title venue-link" href={venue.mapUrl} target="_blank" rel="noopener noreferrer">
              {venue.name} <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <p className="fact-caption">{venue.city}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
