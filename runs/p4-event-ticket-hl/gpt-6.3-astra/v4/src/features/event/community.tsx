import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';
import { MessageDialog, Subscribe } from './controls';

interface CommunityProps {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}

export function Community({ community, hosts, going }: CommunityProps) {
  return (
    <aside className="text-sm">
      <div className="flex items-center justify-between gap-2">
        <a href={community.websiteUrl} className="flex items-center gap-3">
          <Image
            unoptimized
            src={community.logoUrl}
            alt=""
            width={32}
            height={32}
            className="rounded-lg"
          />
          <div>
            <p className="muted text-xs">Presented by</p>
            <span className="text-base font-medium">{community.name}</span>
            <ChevronRight className="inline muted" size={16} />
          </div>
        </a>
        <Subscribe subscribed={community.isSubscribed} />
      </div>
      <p className="muted mt-3 leading-[21px]">{community.description}</p>
      <a
        className="muted mt-2 flex items-center w-fit h-5"
        href={community.websiteUrl}
        aria-label="Community website"
      >
        <Globe size={16} />
      </a>
      <h2 className="mt-6">Hosted By</h2>
      <ul className="mt-4 grid gap-3.5">
        {hosts.map((host) => (
          <li className="flex gap-2 items-center text-base font-medium" key={host.id}>
            <Image
              unoptimized
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="rounded-full"
            />
            <span>{host.name}</span>
            {host.socialLinks.x && (
              <a
                className="ml-auto muted grid place-items-center"
                href={host.socialLinks.x}
                aria-label={`${host.name} on X`}
              >
                𝕏
              </a>
            )}
          </li>
        ))}
      </ul>
      <h2 className="mt-6">{going.totalCount} Going</h2>
      <div className="flex -space-x-2.5 mt-4">
        {going.featured.map((person) => (
          <Image
            unoptimized
            key={person.id}
            src={person.avatarUrl}
            width={24}
            height={24}
            className="rounded-full ring-2 ring-white"
            alt={person.name}
          />
        ))}
      </div>
      <p className="muted mt-2">{going.summaryText}</p>
      <div className="mt-5 flex flex-col items-start gap-2 font-medium muted">
        <MessageDialog kind="contact" />
        <MessageDialog kind="report" />
      </div>
    </aside>
  );
}
