import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail, EventRichTextSegment } from '@/types/event';

export function EventHeader({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <header className="event-heading">
      <a className="featured-badge" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} />
        <span>{featuredIn.label}{' '}<strong>{featuredIn.region}</strong></span>
        <ChevronRight size={14} aria-hidden />
      </a>
      <h1>{event.title}</h1>
      <div className="event-facts">
        <div className="event-fact">
          <div className="fact-icon date-icon" aria-hidden>
            <span>{schedule.monthShort}</span>
            <strong>{schedule.dayOfMonth}</strong>
          </div>
          <div>
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            <p>{schedule.displayTimeRange}</p>
          </div>
        </div>
        <a className="event-fact venue-link" href={venue.mapUrl} id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}>
          <div className="fact-icon"><MapPin size={21} aria-hidden /></div>
          <div>
            <span className="venue-name">{venue.name} <ArrowUpRight size={14} aria-hidden /></span>
            <p>{venue.city}</p>
          </div>
        </a>
      </div>
    </header>
  );
}

function renderSegment(segment: EventRichTextSegment, index: number) {
  if (segment.href) {
    return <a key={index} href={segment.href}>{segment.text}</a>;
  }

  if (segment.bold) {
    return <strong key={index}>{segment.text}</strong>;
  }

  return segment.text;
}

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="event-about" id="about" aria-labelledby="about-title">
      <h2 className="section-title" id="about-title">{about.heading}</h2>
      <div className="about-copy">
        {about.blocks.map(({ id, type, segments }) => {
          const Tag = type === 'subheading' ? 'h3' : 'p';

          return <Tag key={id}>{segments.map(renderSegment)}</Tag>;
        })}
      </div>
    </section>
  );
}
