import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventHeading({ title, featured, schedule, venue }: {
  title: string;
  featured: EventDetail['featuredIn'];
  schedule: EventDetail['schedule'];
  venue: EventDetail['venue'];
}) {
  return (
    <header className="event-heading">
      <a className="featured" href={featured.href}>
        <Image src={featured.iconUrl} alt="" width={18} height={18} />
        <span>{featured.label} <strong>{featured.region}</strong></span>
        <ChevronRight size={15} />
      </a>
      <h1>{title}</h1>
      <div className="event-meta" id="schedule">
        <div className="meta-row">
          <div className="meta-icon date-icon" aria-hidden="true"><span>{schedule.monthShort}</span>{schedule.dayOfMonth}</div>
          <div><time dateTime={schedule.startAt}>{schedule.displayDate}</time><p>{schedule.displayTimeRange}</p></div>
        </div>
        <a className="meta-row venue-link" href={venue.mapUrl}>
          <span className="meta-icon"><MapPin size={22} /></span>
          <span><strong>{venue.name} <ArrowUpRight size={14} /></strong><span className="venue-city">{venue.city}</span></span>
        </a>
      </div>
    </header>
  );
}

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="event-about" id="about" aria-labelledby="about-heading">
      <h2 className="section-heading" id="about-heading">{about.heading}</h2>
      <div className="about-copy">
        {about.blocks.map((block) => {
          const Tag = block.type === 'subheading' ? 'h3' : 'p';

          return (
            <Tag key={block.id}>
              {block.segments.map(({ text, href, bold }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                return href ? <a key={index} href={href}>{content}</a> : <span key={index}>{content}</span>;
              })}
            </Tag>
          );
        })}
      </div>
    </section>
  );
}
