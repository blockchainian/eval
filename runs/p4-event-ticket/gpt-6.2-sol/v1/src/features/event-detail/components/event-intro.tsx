import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { EventDetail } from '@/types/event';

export function EventCover({ src, title, color }: { src: string; title: string; color: string }) {
  return (
    <div className="cover" style={{ '--cover-color': color } as CSSProperties}>
      <Image src={src} width={658} height={658} sizes="(max-width: 620px) calc(100vw - 40px), (max-width: 859px) 580px, 330px" preload alt={title + ' event artwork'} />
    </div>
  );
}

export function EventIntro({ title, featuredIn, schedule, venue }: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>) {
  return (
    <section className="event-intro" aria-labelledby="event-title">
      <a className="featured-pill" href={featuredIn.href}>
        <Image src={featuredIn.iconUrl} width={22} height={22} alt="" />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={13} />
      </a>
      <h1 id="event-title">{title}</h1>
      <div className="event-facts">
        <div className="fact">
          <div className="date-tile" aria-hidden="true"><span>{schedule.monthShort}</span><strong>{schedule.dayOfMonth}</strong></div>
          <div>
            <time dateTime={schedule.startAt} className="fact-title">{schedule.displayDate}</time>
            <div className="fact-description tabular-nums">{schedule.displayTimeRange}</div>
          </div>
        </div>
        <div className="fact" id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}>
          <div className="place-tile"><MapPin size={20} strokeWidth={1.75} /></div>
          <div>
            <a href={venue.mapUrl} target="_blank" rel="noopener noreferrer" className="fact-title">{venue.name} <ArrowUpRight size={14} /></a>
            <div className="fact-description">{venue.city}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function AboutEvent({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section className="about-event" aria-labelledby="about-title">
      <h2 className="section-label" id="about-title">{about.heading}</h2>
      <div className="about-copy">
        {about.blocks.map((block) => {
          const Tag = block.type === 'subheading' ? 'h3' : 'p';
          return <Tag key={block.id}>{block.segments.map((segment, index) => {
            const text = segment.bold ? <strong>{segment.text}</strong> : segment.text;
            return segment.href
              ? <a key={index} href={segment.href} target="_blank" rel="noopener noreferrer">{text}</a>
              : <span key={index}>{text}</span>;
          })}</Tag>;
        })}
      </div>
    </section>
  );
}
