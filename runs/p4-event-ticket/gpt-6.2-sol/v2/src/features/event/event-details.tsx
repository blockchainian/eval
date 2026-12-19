import Image from 'next/image';
import { ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventDetails({ featuredIn, title, schedule, venue }: Pick<EventDetail, 'featuredIn' | 'title' | 'schedule' | 'venue'>) {
  return (
    <section className="event-details" aria-labelledby="event-title">
      <a className="featured-badge" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} alt="" width={20} height={20} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={15} aria-hidden="true" />
      </a>
      <h1 id="event-title">{title}</h1>
      <div className="event-facts">
        <div className="event-fact" id="schedule">
          <div className="date-tile" aria-hidden="true">
            <span>{schedule.monthShort}</span>
            <strong>{schedule.dayOfMonth}</strong>
          </div>
          <div>
            <time className="fact-title" dateTime={schedule.startAt}>{schedule.displayDate}</time>
            <p>{schedule.displayTimeRange}</p>
          </div>
        </div>
        <div className="event-fact" id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}>
          <div className="venue-tile"><MapPin size={20} aria-hidden="true" /></div>
          <div>
            <a className="fact-title venue-link" href={venue.mapUrl} target="_blank" rel="noopener noreferrer">
              {venue.name} <span aria-hidden="true">↗</span>
            </a>
            <p>{venue.city}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function EventAbout({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section className="event-about" id="about" aria-labelledby="about-title">
      <h2 id="about-title">{about.heading}</h2>
      {about.blocks.map((block) => {
        const Tag = block.type === 'subheading' ? 'h3' : 'p';

        return (
          <Tag key={block.id}>
            {block.segments.map((segment, index) => {
              const content = segment.bold ? <strong>{segment.text}</strong> : segment.text;

              return segment.href ? (
                <a key={index} href={segment.href} target="_blank" rel="noopener noreferrer">{content}</a>
              ) : <span key={index}>{content}</span>;
            })}
          </Tag>
        );
      })}
    </section>
  );
}
