import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';
import { Subscribe } from './preferences';
import { MessageDialog } from './message-dialog';

interface Props {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}

export function Community({ community, hosts, going }: Props) {
  return (
    <aside id="community">
      <div className="presenter">
        <a href={community.websiteUrl}>
          <Image src={community.logoUrl} alt="" width={32} height={32} unoptimized />
          <div><small>Presented by</small>{community.name} <ChevronRight size={15} /></div>
        </a>
        <Subscribe subscribed={community.isSubscribed} />
      </div>
      <p>{community.description}</p>
      <a className="website" aria-label={community.name + ' website'} href={community.websiteUrl}><Globe size={16} /></a>
      <h2 className="section-heading">Hosted By</h2>
      {hosts.map(host => (
        <div className="host" key={host.id}>
          <Image width={24} height={24} src={host.avatarUrl} alt="" unoptimized />
          {host.name}
          {host.socialLinks.x && <a aria-label={host.name + ' on X'} href={host.socialLinks.x}>𝕏</a>}
        </div>
      ))}
      <h2 className="section-heading">{going.totalCount} Going</h2>
      <div className="attendees">
        {going.featured.map(person => (
          <Image width={24} height={24} key={person.id} src={person.avatarUrl} alt={person.name} unoptimized />
        ))}
      </div>
      <p>{going.summaryText}</p>
      <div className="community-actions">
        <MessageDialog kind="contact">Contact the Host</MessageDialog>
        <MessageDialog kind="report">Report Event</MessageDialog>
      </div>
    </aside>
  );
}
