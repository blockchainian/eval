import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { EventAction, Subscribe } from './controls';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy: community, hostedBy, going } = event;

  return (
    <aside>
      <div className="presenter">
        <a href={community.websiteUrl}>
          <Image src={community.logoUrl} width={32} height={32} alt="" />
          <div>
            <small>Presented by</small>
            {community.name} <ChevronRight size={15} className="inline text-neutral-500" />
          </div>
        </a>
        <Subscribe subscribed={community.isSubscribed} />
      </div>
      <p>{community.description}</p>
      <a className="website" href={community.websiteUrl} aria-label="Community website"><Globe size={16} /></a>
      <h2>Hosted By</h2>
      {hostedBy.map(({ id, avatarUrl, name, socialLinks }) => (
        <div className="host" key={id}>
          <Image src={avatarUrl} alt="" width={24} height={24} />
          {name}
          {socialLinks.website && <a href={socialLinks.website} aria-label={`${name} website`}><Globe size={16} /></a>}
          {socialLinks.x && <a href={socialLinks.x} aria-label={`${name} on X`}>𝕏</a>}
        </div>
      ))}
      <h2>{going.totalCount} Going</h2>
      <div className="attendees">
        {going.featured.map(({ id, name, avatarUrl }) => (
          <Image key={id} src={avatarUrl} alt={name} width={24} height={24} />
        ))}
      </div>
      <p>{going.summaryText}</p>
      <div className="feedback">
        <EventAction kind="contact" />
        <EventAction kind="report" />
      </div>
    </aside>
  );
}
