import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import { MessageDialog } from '@/features/event/message-dialog';
import { SubscribeButton } from '@/features/event/subscribe-button';
import type { EventDetail } from '@/types/event';

export function EventSidebar({ event }: { event: EventDetail }) {
  const { presentedBy, hostedBy, going, slug } = event;

  return (
    <aside className="event-sidebar" aria-label="Event community">
      <section aria-labelledby="community-name">
        <div className="community-heading">
          <Image className="community-logo" src={presentedBy.logoUrl} alt="" width={32} height={32} />
          <div className="community-name">
            <p>Presented by</p>
            <h2 id="community-name">
              <a href={presentedBy.websiteUrl}>{presentedBy.name} <ChevronRight size={14} aria-hidden /></a>
            </h2>
          </div>
          <SubscribeButton slug={slug} subscribed={presentedBy.isSubscribed} />
        </div>
        <p className="community-description">{presentedBy.description}</p>
        <a className="community-website" href={presentedBy.websiteUrl} aria-label={`${presentedBy.name} website`}>
          <Globe size={16} aria-hidden />
        </a>
      </section>
      <section className="sidebar-section" aria-labelledby="hosts-title">
        <h2 className="section-title" id="hosts-title">Hosted By</h2>
        <ul className="host-list">
          {hostedBy.map((host) => (
            <li key={host.id}>
              <Image className="avatar" src={host.avatarUrl} alt="" width={24} height={24} />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} aria-label={`${host.name} on X`}>𝕏</a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="sidebar-section" aria-labelledby="going-title">
        <h2 className="section-title" id="going-title">{going.totalCount} Going</h2>
        <ul className="attendee-avatars" aria-label="Featured attendees">
          {going.featured.map((attendee) => (
            <li key={attendee.id}>
              <Image className="avatar" src={attendee.avatarUrl} alt={attendee.name} width={24} height={24} />
            </li>
          ))}
        </ul>
        <p className="going-summary">{going.summaryText}</p>
      </section>
      <div className="event-links">
        <MessageDialog slug={slug} kind="contact" />
        <MessageDialog slug={slug} kind="report" />
      </div>
    </aside>
  );
}
