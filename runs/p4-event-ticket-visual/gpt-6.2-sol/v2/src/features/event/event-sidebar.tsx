import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import { EventMessageDialog } from '@/features/event/registration-dialogs';
import { SubscriptionToggle } from '@/features/event/subscription-toggle';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';

type SidebarProps = {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
};

export function EventSidebar({ community, hosts, going }: SidebarProps) {
  return (
    <aside className="event-sidebar" id="community" aria-label="Event community">
      <section className="community">
        <div className="community-header">
          <a className="community-name" href={community.websiteUrl}>
            <Image className="community-logo" src={community.logoUrl} alt="" width={32} height={32} />
            <span>
              <small>Presented by</small>
              <strong>{community.name} <ChevronRight size={14} /></strong>
            </span>
          </a>
          <SubscriptionToggle subscribed={community.isSubscribed} />
        </div>
        <p>{community.description}</p>
        <a className="community-site icon-link" href={community.websiteUrl} aria-label={`${community.name} website`}><Globe size={16} /></a>
      </section>
      <section className="hosts" aria-labelledby="hosts-heading">
        <h2 className="section-heading" id="hosts-heading">Hosted By</h2>
        <ul>
          {hosts.map((host) => (
            <li key={host.id}>
              <Image className="avatar" src={host.avatarUrl} alt="" width={24} height={24} />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a className="icon-link host-social" href={host.socialLinks.x} aria-label={`${host.name} on X`}>𝕏</a>
              )}
              {host.socialLinks.website && (
                <a className="icon-link host-social" href={host.socialLinks.website} aria-label={`${host.name} website`}><Globe size={16} /></a>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="going" aria-labelledby="going-heading">
        <h2 className="section-heading" id="going-heading">{going.totalCount} Going</h2>
        <ul className="attendee-avatars" aria-label="Featured attendees">
          {going.featured.map((attendee) => (
            <li key={attendee.id}><Image className="avatar" src={attendee.avatarUrl} alt={attendee.name} width={24} height={24} /></li>
          ))}
        </ul>
        <p>{going.summaryText}</p>
      </section>
      <div className="sidebar-links">
        <EventMessageDialog kind="contact" className="sidebar-action" />
        <EventMessageDialog kind="report" className="sidebar-action" />
      </div>
    </aside>
  );
}
