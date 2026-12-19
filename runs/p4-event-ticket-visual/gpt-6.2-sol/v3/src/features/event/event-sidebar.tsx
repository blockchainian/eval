import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { EventFormDialog } from '@/features/event/event-form-dialog';
import { SubscribeButton } from '@/features/event/subscribe-button';

export function EventSidebar({ event }: { event: EventDetail }) {
  const { presentedBy, hostedBy, going, featuredIn } = event;

  return (
    <aside className="event-sidebar" aria-label="Community and guests">
      <section id={featuredIn.href.slice(1)} aria-label="Presented by">
        <div className="community-line">
          <a className="community-link" href={presentedBy.websiteUrl}>
            <Image src={presentedBy.logoUrl} alt="" width={32} height={32} />
            <span><small>Presented by</small><strong>{presentedBy.name} <ChevronRight size={14} /></strong></span>
          </a>
          <SubscribeButton subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="community-description">{presentedBy.description}</p>
        <a className="community-website" href={presentedBy.websiteUrl} aria-label={`${presentedBy.name} website`}>
          <Globe size={16} />
        </a>
      </section>
      <section aria-labelledby="hosts-title">
        <h2 className="section-label" id="hosts-title">Hosted By</h2>
        <ul className="host-list">
          {hostedBy.map((host) => (
            <li key={host.id}>
              <Image className="avatar" src={host.avatarUrl} alt="" width={24} height={24} />
              <span>{host.name}</span>
              {host.socialLinks.x && <a href={host.socialLinks.x} aria-label={`${host.name} on X`}>𝕏</a>}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="going-title">
        <h2 className="section-label" id="going-title">{going.totalCount} Going</h2>
        <div className="attendee-stack">
          {going.featured.map((attendee) => (
            <Image className="avatar" key={attendee.id} src={attendee.avatarUrl}
              alt={attendee.name} width={24} height={24} />
          ))}
        </div>
        <p>{going.summaryText}</p>
      </section>
      <div className="sidebar-actions">
        <EventFormDialog kind="contact" />
        <EventFormDialog kind="report" />
      </div>
    </aside>
  );
}
