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
        <ChevronRight size={15} />
      </a>
      <h1>{event.title}</h1>
      <div className="detail">
        <div className="detail-icon" aria-hidden="true">
          <span>{schedule.monthShort}</span>{schedule.dayOfMonth}
        </div>
        <div>
          <strong>{schedule.displayDate}</strong>
          <time dateTime={schedule.startAt}>{schedule.displayTimeRange}</time>
        </div>
      </div>
      <a href={venue.mapUrl} className="detail mt-4" title={venue.address}>
        <div className="detail-icon"><MapPin size={21} /></div>
        <div>
          <strong>{venue.name} <ArrowUpRight className="inline text-gray-500" size={16} /></strong>
          <div>{venue.city}</div>
        </div>
      </a>
    </header>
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
            {segments.map(({ text, href, bold }) => {
              const content = bold ? <strong>{text}</strong> : text;

              return href ? <a key={text} href={href}>{content}</a> : <span key={text}>{content}</span>;
            })}
          </Block>
        );
      })}
    </section>
  );
}
