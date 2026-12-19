import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail, EventTicket } from '@/types/event';
import { RegistrationCard } from './registration-card';

export function EventDetails({ event, ticket }: { event: EventDetail; ticket: EventTicket }) {
  const { about, featuredIn, schedule, venue } = event;

  return (
    <div className="event-details">
      <a className="featured-badge" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={14} aria-hidden />
      </a>
      <h1>{event.title}</h1>
      <div className="event-facts">
        <div className="event-fact tabular-nums" id="schedule">
          <div className="fact-tile calendar-tile" aria-hidden>
            <span>{schedule.monthShort}</span>
            <strong>{schedule.dayOfMonth}</strong>
          </div>
          <div>
            <time className="fact-title" dateTime={schedule.startAt}>{schedule.displayDate}</time>
            <p className="muted">{schedule.displayTimeRange}</p>
          </div>
        </div>
        <div className="event-fact" id={featuredIn.href.slice(1)}>
          <div className="fact-tile"><MapPin size={21} aria-hidden /></div>
          <div>
            <a className="fact-title venue-link" href={venue.mapUrl} target="_blank" rel="noopener noreferrer">
              {venue.name} <ArrowUpRight size={15} aria-hidden />
            </a>
            <p className="muted">{venue.city}</p>
          </div>
        </div>
      </div>
      <RegistrationCard registration={event.registration} ticket={ticket} startsInLabel={schedule.startsInLabel} />
      <section className="event-about" id="about-event" aria-labelledby="about-heading">
        <h2 id="about-heading">{about.heading}</h2>
        {about.blocks.map((block) => {
          const Tag = block.type === 'subheading' ? 'h3' : 'p';

          return (
            <Tag key={block.id}>
              {block.segments.map(({ text, bold, href }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                return href
                  ? <a key={index} href={href} target="_blank" rel="noopener noreferrer">{content}</a>
                  : <span key={index}>{content}</span>;
              })}
            </Tag>
          );
        })}
      </section>
    </div>
  );
}
