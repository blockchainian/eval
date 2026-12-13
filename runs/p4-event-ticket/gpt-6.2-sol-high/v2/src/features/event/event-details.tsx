import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { EventDetail } from '@/types/event';

export function EventCover({
  title,
  imageUrl,
  color,
}: {
  title: string;
  imageUrl: string;
  color: string;
}) {
  return (
    <div className="event-cover" style={{ '--cover-color': color } as CSSProperties}>
      <Image
        src={imageUrl}
        alt={`${title} event cover`}
        width={658}
        height={658}
        sizes="(min-width: 1024px) 330px, (min-width: 430px) 390px, calc(100vw - 40px)"
        preload
      />
    </div>
  );
}

export function EventOverview({
  title,
  featuredIn,
  schedule,
  venue,
}: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>) {
  return (
    <header className="event-overview">
      <a
        className="featured-badge"
        href={featuredIn.href}
        id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}
      >
        <Image src={featuredIn.iconUrl} alt="" width={20} height={20} />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={14} aria-hidden="true" />
      </a>
      <h1 id="event-title">{title}</h1>
      <div className="event-facts" id="schedule">
        <div className="event-fact">
          <div className="schedule-tile" aria-hidden="true">
            <span>{schedule.monthShort}</span>
            <strong>{schedule.dayOfMonth}</strong>
          </div>
          <div>
            <time className="fact-title" dateTime={schedule.startAt}>{schedule.displayDate}</time>
            <div className="fact-caption tabular-nums">{schedule.displayTimeRange}</div>
          </div>
        </div>
        <div className="event-fact">
          <div className="venue-tile">
            <MapPin size={20} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div>
            <a
              className="fact-title venue-link"
              href={venue.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {venue.name}<ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <div className="fact-caption">{venue.city}</div>
          </div>
        </div>
      </div>
    </header>
  );
}

export function EventAbout({ about }: { about: EventDetail['about'] }) {
  return (
    <section className="event-about" aria-labelledby="about-heading">
      <h2 id="about-heading">{about.heading}</h2>
      <div className="about-copy">
        {about.blocks.map((block) => {
          const Tag = block.type === 'subheading' ? 'h3' : 'p';

          return (
            <Tag key={block.id}>
              {block.segments.map((segment, index) => {
                const content = segment.bold ? <strong>{segment.text}</strong> : segment.text;
                return segment.href ? (
                  <a key={index} href={segment.href} target="_blank" rel="noopener noreferrer">
                    {content}
                  </a>
                ) : <span key={index}>{content}</span>;
              })}
            </Tag>
          );
        })}
      </div>
    </section>
  );
}
