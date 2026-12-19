import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { Contact, Report, Subscribe } from './controls';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy: community, hostedBy, going } = event;

  return (
    <aside>
      <div className="flex items-center justify-between gap-2">
        <a className="flex items-center gap-3" href={community.websiteUrl}>
          <Image src={community.logoUrl} alt="" width={32} height={32} className="rounded-lg" />
          <div>
            <div className="text-xs">Presented by</div>
            <strong>{community.name}<ChevronRight className="inline text-gray-500" size={15} /></strong>
          </div>
        </a>
        <Subscribe subscribed={community.isSubscribed} />
      </div>
      <p className="mt-3">{community.description}</p>
      <a className="website" href={community.websiteUrl} aria-label="Community website"><Globe size={16} /></a>
      <h2>Hosted By</h2>
      <ul className="grid gap-3">
        {hostedBy.map(host => (
          <li key={host.id} className="flex items-center gap-2">
            <Image src={host.avatarUrl} alt="" width={24} height={24} className="rounded-full" />
            <strong>{host.name}</strong>
            {host.socialLinks.x && (
              <a className="ml-auto grid place-items-center text-lg" href={host.socialLinks.x} aria-label={`${host.name} on X`}>𝕏</a>
            )}
          </li>
        ))}
      </ul>
      <h2>{going.totalCount} Going</h2>
      <div className="flex -space-x-[10px] mb-2">
        {going.featured.map(person => (
          <Image key={person.id} src={person.avatarUrl} alt={person.name} width={24} height={24}
            className="rounded-full outline-2 outline-(--surface-canvas)" />
        ))}
      </div>
      <p>{going.summaryText}</p>
      <div className="mt-5 grid justify-items-start gap-2">
        <Contact />
        <Report />
      </div>
    </aside>
  );
}
