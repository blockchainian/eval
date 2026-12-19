import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventHeading({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, title, venue } = event;

  return (
    <header className="event-heading">
      <a className="featured-badge" href={featuredIn.href} aria-label={`${featuredIn.label} ${featuredIn.region}`}>
        <Image src={featuredIn.iconUrl} alt="" width={18} height={18} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={14} />
      </a>
      <h1>{title}</h1>
      <div className="event-facts">
        <div className="event-fact">
          <div className="fact-icon date-icon" aria-hidden="true">
            <span>{schedule.monthShort}</span>
            <strong>{schedule.dayOfMonth}</strong>
          </div>
          <div>
            <time dateTime={schedule.startAt}>{schedule.displayDate}</time>
            <p>{schedule.displayTimeRange}</p>
          </div>
        </div>
        <a className="event-fact" href={venue.mapUrl} id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}>
          <span className="fact-icon"><MapPin size={21} /></span>
          <div>
            <span className="venue-name">{venue.name} <ArrowUpRight size={14} /></span>
            <p>{venue.city}</p>
          </div>
        </a>
      </div>
    </header>
  );
}

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="event-about" aria-labelledby="about-heading">
      <h2 className="section-heading" id="about-heading">{about.heading}</h2>
      <div className="about-copy">
        {about.blocks.map((block) => {
          const Block = block.type === 'subheading' ? 'h3' : 'p';

          return (
            <Block key={block.id}>
              {block.segments.map(({ text, href, bold }, index) => {
                const content = href ? <a href={href}>{text}</a> : text;
                return bold ? <strong key={index}>{content}</strong> : <span key={index}>{content}</span>;
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}
