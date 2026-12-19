import Image from 'next/image';
import { ArrowUpRight, ChevronRight, MapPin } from 'lucide-react';
import { fetchEventDetail, fetchEventTicket, fetchViewer } from '@/lib/api/client';
import { Navigation } from '@/features/event/navigation';
import { Community } from '@/features/event/community';
import { Registration } from '@/features/event/registration';
import '@/features/event/event.css';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [viewer, event, ticket] = await Promise.all([
    fetchViewer(), fetchEventDetail(), fetchEventTicket(),
  ]);
  const { featuredIn, schedule, venue, about } = event;

  return (
    <>
      <Navigation viewer={viewer} />
      <main>
        <Image className="cover" src={event.coverImageUrl} alt={event.title}
          width={330} height={330} preload unoptimized
          style={{ boxShadow: `0 16px 46px -6px color-mix(in srgb, ${event.themeColor} 30%, transparent)` }} />
        <article>
          <a className="featured" href={featuredIn.href}>
            <Image src={featuredIn.iconUrl} alt="" width={18} height={18} unoptimized />
            {featuredIn.label} <b>{featuredIn.region}</b><ChevronRight size={15} />
          </a>
          <h1>{event.title}</h1>
          <div className="detail">
            <div className="tile" aria-hidden><span>{schedule.monthShort}</span>{schedule.dayOfMonth}</div>
            <div><time dateTime={schedule.startAt}>{schedule.displayDate}</time>
              <p>{schedule.displayTimeRange}</p></div>
          </div>
          <a className="detail" href={venue.mapUrl} title={venue.address}>
            <div className="tile"><MapPin size={20} /></div>
            <div>{venue.name} <ArrowUpRight className="inline" size={15} /><p>{venue.city}</p></div>
          </a>
          <Registration registration={event.registration} ticket={ticket} countdown={schedule.startsInLabel} />
          <section className="about">
            <h2>{about.heading}</h2>
            {about.blocks.map(block => {
              const Tag = block.type === 'subheading' ? 'h3' : 'p';
              return (
                <Tag key={block.id}>
                  {block.segments.map(({ text, href, bold }, i) => {
                    const content = bold ? <strong>{text}</strong> : text;
                    return href ? <a href={href} key={i}>{content}</a> : <span key={i}>{content}</span>;
                  })}
                </Tag>
              );
            })}
          </section>
        </article>
        <Community event={event} />
      </main>
    </>
  );
}
