import Image from 'next/image';
import { ArrowUpRight, ChevronRight, Globe, MapPin } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { MessageDialog } from './message-dialog';
import { SubscriptionToggle } from './subscription-toggle';

export function EventHeading({ title, featuredIn, schedule, venue }: Pick<EventDetail, 'title' | 'featuredIn' | 'schedule' | 'venue'>) {
  return (
    <header className="event-heading">
      <a href={featuredIn.href} className="featured">
        <Image src={featuredIn.iconUrl} width={18} height={18} alt="" />
        <span>{featuredIn.label} <strong>{featuredIn.region}</strong></span>
        <ChevronRight size={14} aria-hidden="true" />
      </a>
      <h1>{title}</h1>
      <div className="event-facts">
        <div className="event-fact">
          <div className="fact-icon date-icon" aria-hidden="true"><span>{schedule.monthShort}</span><strong>{schedule.dayOfMonth}</strong></div>
          <div>
            <time dateTime={schedule.startAt} className="fact-title">{schedule.displayDate}</time>
            <p>{schedule.displayTimeRange}</p>
          </div>
        </div>
        <div className="event-fact" id={featuredIn.href.startsWith('#') ? featuredIn.href.slice(1) : undefined}>
          <span className="fact-icon"><MapPin size={22} aria-hidden="true" /></span>
          <div>
            <a className="fact-title venue-link" href={venue.mapUrl} title={venue.address}>{venue.name} <ArrowUpRight size={14} aria-hidden="true" /></a>
            <p>{venue.city}</p>
          </div>
        </div>
      </div>
    </header>
  );
}

export function EventAbout({ about }: Pick<EventDetail, 'about'>) {
  return (
    <section className="event-about">
      <h2 className="section-title">{about.heading}</h2>
      <div className="about-copy">
        {about.blocks.map(({ id, type, segments }) => {
          const Block = type === 'subheading' ? 'h3' : 'p';
          return (
            <Block key={id}>
              {segments.map(({ text, href, bold }, index) => {
                const content = bold ? <strong>{text}</strong> : text;
                return href ? <a key={index} href={href}>{content}</a> : <span key={index}>{content}</span>;
              })}
            </Block>
          );
        })}
      </div>
    </section>
  );
}

export function EventSidebar({ presentedBy, hostedBy, going }: Pick<EventDetail, 'presentedBy' | 'hostedBy' | 'going'>) {
  return (
    <aside className="event-sidebar" aria-label="Event community">
      <section>
        <div className="community-heading">
          <a href={presentedBy.websiteUrl}>
            <Image src={presentedBy.logoUrl} width={32} height={32} alt="" />
            <span><small>Presented by</small><strong>{presentedBy.name} <ChevronRight size={13} aria-hidden="true" /></strong></span>
          </a>
          <SubscriptionToggle subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="community-description">{presentedBy.description}</p>
        <a className="social-link" href={presentedBy.websiteUrl} aria-label="Community website"><Globe size={16} aria-hidden="true" /></a>
      </section>
      <section>
        <h2 className="section-title">Hosted By</h2>
        <ul className="hosts">
          {hostedBy.map((host) => (
            <li key={host.id}>
              <Image src={host.avatarUrl} width={24} height={24} alt="" className="avatar" />
              <strong>{host.name}</strong>
              {host.socialLinks.x && <a href={host.socialLinks.x} className="social-link" aria-label={`${host.name} on X`}>𝕏</a>}
              {host.socialLinks.website && <a href={host.socialLinks.website} className="social-link" aria-label={`${host.name}’s website`}><Globe size={16} /></a>}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="section-title">{going.totalCount} Going</h2>
        <ul className="attendees" aria-label="Featured attendees">
          {going.featured.map((person) => (
            <li key={person.id}><Image src={person.avatarUrl} width={24} height={24} alt={person.name} className="avatar" /></li>
          ))}
        </ul>
        <p className="attendee-summary">{going.summaryText}</p>
      </section>
      <div className="sidebar-actions"><MessageDialog kind="contact" /><MessageDialog kind="report" /></div>
    </aside>
  );
}
