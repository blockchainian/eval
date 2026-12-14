import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventHeader({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <header>
      <a className="featured" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} width={18} height={18} unoptimized alt="" />
        <span>{featuredIn.label} <b>{featuredIn.region}</b></span>
        <ChevronRight size={15} />
      </a>
      <h1>{event.title}</h1>
      <div className="detail-row">
        <div aria-hidden className="tile">
          <span>{schedule.monthShort}</span>{schedule.dayOfMonth}
        </div>
        <div><time dateTime={schedule.startAt}>{schedule.displayDate}</time>
          <p>{schedule.displayTimeRange}</p></div>
      </div>
      <a className="detail-row" href={venue.mapUrl} title={venue.address}>
        <div className="tile"><MapPin size={21} /></div>
        <div>{venue.name} <ArrowUpRight size={16} className="inline opacity-50" />
          <p>{venue.city}</p></div>
      </a>
    </header>
  );
}

export function About({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="about">
      <h2 className="section-heading">{about.heading}</h2>
      {about.blocks.map(block => {
        const Tag = block.type === 'subheading' ? 'h3' : 'p';

        return (
          <Tag key={block.id}>
            {block.segments.map(({ text, href, bold }, i) => {
              const content = bold ? <strong>{text}</strong> : text;

              return href ? <a key={i} href={href}>{content}</a> : <span key={i}>{content}</span>;
            })}
          </Tag>
        );
      })}
    </section>
  );
}
