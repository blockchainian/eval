import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventHeader({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <header>
      <a className="featured" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={14} />
      </a>
      <h1>{event.title}</h1>
      <div className="event-facts">
        <div className="event-fact">
          <div className="fact-icon date-icon" aria-hidden="true">
            <span>{schedule.monthShort}</span>{schedule.dayOfMonth}
          </div>
          <div>
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            <p>{schedule.displayTimeRange}</p>
          </div>
        </div>
        <a className="event-fact venue" href={venue.mapUrl} title={venue.address}>
          <span className="fact-icon"><MapPin size={22} /></span>
          <div>
            <span>{venue.name} <ArrowUpRight size={14} /></span>
            <p>{venue.city}</p>
          </div>
        </a>
      </div>
    </header>
  );
}

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="event-about" aria-labelledby="about-title">
      <h2 className="section-label" id="about-title">{about.heading}</h2>
      <div className="about-copy">
        {about.blocks.map(({ id, type, segments }) => {
          const Element = type === 'subheading' ? 'h3' : 'p';

          return <Element key={id}>{segments.map(({ text, href, bold }) => {
            if (href) {
              return <a key={text} href={href}>{text}</a>;
            }
            if (bold) {
              return <strong key={text}>{text}</strong>;
            }
            return text;
          })}</Element>;
        })}
      </div>
    </section>
  );
}
