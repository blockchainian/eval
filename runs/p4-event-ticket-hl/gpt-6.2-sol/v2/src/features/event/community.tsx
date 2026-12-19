import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';
import { MessageDialog } from '@/features/event/message-dialog';
import { SubscribeButton } from '@/features/event/subscribe-button';

export function Community({ community, hosts, going }: {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}) {
  return (
    <aside className="community" id="featured-singapore" aria-label="Event community">
      <div className="community-heading">
        <a href={community.websiteUrl} className="community-identity">
          <Image src={community.logoUrl} width={32} height={32} alt="" />
          <span><small>Presented by</small><strong>{community.name} <ChevronRight size={14} /></strong></span>
        </a>
        <SubscribeButton subscribed={community.isSubscribed} />
      </div>
      <p className="community-description">{community.description}</p>
      <a className="icon-link" href={community.websiteUrl} aria-label={`${community.name} website`}><Globe size={16} /></a>

      <section>
        <h2 className="section-heading">Hosted By</h2>
        <ul className="hosts">
          {hosts.map((host) => (
            <li key={host.id}>
              <Image className="avatar" src={host.avatarUrl} alt="" width={24} height={24} />
              <strong>{host.name}</strong>
              {host.socialLinks.x && <a className="icon-link host-social" href={host.socialLinks.x} aria-label={`${host.name} on X`}>𝕏</a>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="section-heading">{going.totalCount} Going</h2>
        <ul className="attendee-avatars" aria-label="Featured attendees">
          {going.featured.map((person) => (
            <li key={person.id}><Image className="avatar" src={person.avatarUrl} alt={person.name} width={24} height={24} /></li>
          ))}
        </ul>
        <p>{going.summaryText}</p>
      </section>
      <div className="community-actions">
        <MessageDialog kind="contact" />
        <MessageDialog kind="report" />
      </div>
    </aside>
  );
}
