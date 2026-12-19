import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventHeader({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <header>
      <a className="region" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={15} />
      </a>
      <h1>{event.title}</h1>
      <div className="detail">
        <div className="tile" aria-hidden>
          <span>{schedule.monthShort}</span>{schedule.dayOfMonth}
        </div>
        <div>
          <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          <p>{schedule.displayTimeRange}</p>
        </div>
      </div>
      <a className="detail" href={venue.mapUrl} title={venue.address}>
        <div className="tile"><MapPin size={20} /></div>
        <div>
          {venue.name} <ArrowUpRight className="inline text-neutral-500" size={16} />
          <p>{venue.city}</p>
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
        const Tag = type === 'subheading' ? 'h3' : 'p';

        return (
          <Tag key={id}>
            {segments.map(({ href, text, bold }, index) => {
              const content = bold ? <strong>{text}</strong> : text;

              return href ? <a key={index} href={href}>{content}</a> : <span key={index}>{content}</span>;
            })}
          </Tag>
        );
      })}
    </section>
  );
}
