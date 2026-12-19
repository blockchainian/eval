import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';

export function EventDetails({ event }: { event: EventDetail }) {
  const { featuredIn, schedule, venue } = event;

  return (
    <section className="summary">
      <a href={featuredIn.href} className="badge">
        <Image src={featuredIn.iconUrl} width={20} height={20} alt="" className="rounded-full" />
        {featuredIn.label} <strong>{featuredIn.region}</strong>
        <ChevronRight size={14} />
      </a>
      <h1>{event.title}</h1>
      <div className="flex items-center gap-3">
        <div className="tile" aria-hidden="true">
          <span>{schedule.monthShort}</span>
          {schedule.dayOfMonth}
        </div>
        <div>
          <p className="font-semibold">{schedule.displayDate}</p>
          <p className="secondary">{schedule.displayTimeRange}</p>
        </div>
      </div>
      <a
        className="mt-4 flex w-fit items-center gap-3"
        href={venue.mapUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        <div className="tile">
          <MapPin size={21} />
        </div>
        <div>
          <p className="flex items-center gap-1 font-semibold">
            {venue.name}
            <ArrowUpRight size={16} />
          </p>
          <p className="secondary">{venue.city}</p>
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
            {segments.map(({ href, text, bold }, index) => {
              const content = bold ? <strong>{text}</strong> : text;

              return href ? (
                <a key={index} href={href} target="_blank" rel="noopener noreferrer">
                  {content}
                </a>
              ) : (
                <span key={index}>{content}</span>
              );
            })}
          </Block>
        );
      })}
    </section>
  );
}
