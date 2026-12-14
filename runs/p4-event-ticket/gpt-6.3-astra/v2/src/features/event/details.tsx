import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function Overview({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <section id="event">
      <a href={featuredIn.href} className="featured">
        <Image src={featuredIn.iconUrl} alt="" width={20} height={20} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={14} />
      </a>
      <h1>{event.title}</h1>
      <div className="fact" id="schedule">
        <div className="tile date" aria-hidden="true">
          <span>{schedule.monthShort}</span>{schedule.dayOfMonth}
        </div>
        <div>
          <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          <p>{schedule.displayTimeRange}</p>
        </div>
      </div>
      <a className="fact" href={venue.mapUrl} target="_blank" rel="noopener noreferrer">
        <div className="tile"><MapPin size={23} /></div>
        <div>
          {venue.name} <ArrowUpRight size={16} className="inline-block align-text-top" />
          <p>{venue.city}</p>
        </div>
      </a>
    </section>
  );
}

export function About({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="about">
      <h2>{about.heading}</h2>
      {about.blocks.map(({ id, type, segments }) => {
        const Block = type === 'subheading' ? 'h3' : 'p';

        return (
          <Block key={id}>
            {segments.map(({ text, href, bold }, index) => {
              const content = bold ? <strong>{text}</strong> : text;

              return href ? (
                <a key={index} href={href} target="_blank" rel="noopener noreferrer">{content}</a>
              ) : <span key={index}>{content}</span>;
            })}
          </Block>
        );
      })}
    </section>
  );
}
