import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { Subscribe, Contact, Report } from './controls';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy: group, hostedBy, going } = event;

  return (
    <aside>
      <div className="presenter">
        <Image src={group.logoUrl} width={32} height={32} alt="" unoptimized />
        <a href={group.websiteUrl}><small>Presented by</small>
          {group.name} <ChevronRight size={15} className="inline" />
        </a>
        <Subscribe subscribed={group.isSubscribed} />
      </div>
      <p>{group.description}</p>
      <a className="website" aria-label="Community website" href={group.websiteUrl}><Globe size={16} /></a>
      <h2>Hosted By</h2>
      {hostedBy.map(host => (
        <div className="host" key={host.id}>
          <Image src={host.avatarUrl} width={24} height={24} alt="" unoptimized />
          {host.name}
          {host.socialLinks.x && <a href={host.socialLinks.x} aria-label={`${host.name} on X`}>𝕏</a>}
        </div>
      ))}
      <h2>{going.totalCount} Going</h2>
      <div className="people">
        {going.featured.map(person => (
          <Image key={person.id} src={person.avatarUrl} width={24} height={24} alt={person.name} unoptimized />
        ))}
      </div>
      <p>{going.summaryText}</p>
      <Contact />
      <Report />
    </aside>
  );
}
