import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';
import { ContactHost, ReportEvent } from './message-dialogs';
import { Subscription } from './subscription';

type CommunityProps = {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
};

const heading = 'border-b border-black/6 pb-2 font-semibold';
const socialLink = 'grid size-11 place-items-center md:size-4';

export function Community({ community, hosts, going }: CommunityProps) {
  return (
    <aside className="space-y-6 text-sm text-[#5c6168]">
      <section>
        <div className="flex items-center justify-between gap-2">
          <a href={community.websiteUrl} className="flex min-h-11 items-center gap-3 md:min-h-10">
            <Image unoptimized src={community.logoUrl} width={32} height={32} alt="" className="rounded-lg" />
            <div>
              <p className="text-xs">Presented by</p>
              <h2 className="flex items-center gap-0.5 text-base font-semibold text-[#131517]">
                {community.name} <ChevronRight size={14} className="text-black/40" />
              </h2>
            </div>
          </a>
          <Subscription subscribed={community.isSubscribed} />
        </div>
        <p className="my-3 leading-[21px]">{community.description}</p>
        <a href={community.websiteUrl} aria-label="Community website" className={socialLink}><Globe size={16} /></a>
      </section>

      <section>
        <h2 className={heading}>Hosted By</h2>
        <ul className="mt-4 space-y-3.5">
          {hosts.map(({ id, avatarUrl, name, socialLinks }) => (
            <li key={id} className="flex items-center gap-2">
              <Image unoptimized src={avatarUrl} width={24} height={24} alt="" className="rounded-full" />
              <span className="mr-auto text-base font-semibold text-[#131517]">{name}</span>
              {socialLinks.website && <a className={socialLink} href={socialLinks.website} aria-label={`${name} website`}><Globe size={16} /></a>}
              {socialLinks.x && <a className={socialLink} href={socialLinks.x} aria-label={`${name} on X`}>𝕏</a>}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={heading}>{going.totalCount} Going</h2>
        <div className="mt-4 mb-2 flex -space-x-2.5">
          {going.featured.map((person) => (
            <Image unoptimized key={person.id} src={person.avatarUrl} alt={person.name} width={24} height={24} className="rounded-full ring-1 ring-white" />
          ))}
        </div>
        <p>{going.summaryText}</p>
      </section>

      <div className="flex flex-col items-start gap-2">
        <ContactHost />
        <ReportEvent />
      </div>
    </aside>
  );
}
