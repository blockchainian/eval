import Image from 'next/image';
import { ChevronRight, Globe } from 'lucide-react';
import type { EventDetail } from '@/types/event';
import { sectionHeading } from './details';
import { ContactHost, ReportEvent } from './feedback';
import { Subscription } from './subscription';

const socialLink = 'flex items-center justify-center text-[#676c72] max-md:size-11';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy, hostedBy, going } = event;

  return (
    <aside className="space-y-6">
      <section>
        <div className="flex items-center justify-between gap-2">
          <a href={presentedBy.websiteUrl} className="flex min-h-11 items-center gap-3 md:min-h-10">
            <Image unoptimized src={presentedBy.logoUrl} width={32} height={32} alt="" className="rounded-lg" />
            <div>
              <p className="text-xs text-[#5c6168]">Presented by</p>
              <h2 className="flex items-center font-[570]">{presentedBy.name}<ChevronRight size={15} className="text-[#a3a6a7]" /></h2>
            </div>
          </a>
          <Subscription subscribed={presentedBy.isSubscribed} />
        </div>

        <p className="mt-3 text-sm leading-[21px] text-[#5c6168]">{presentedBy.description}</p>
        <a href={presentedBy.websiteUrl} aria-label="Community website" className={socialLink + ' mt-2 w-fit md:h-[18px]'}>
          <Globe size={16} />
        </a>
      </section>

      <section>
        <h2 className={sectionHeading}>Hosted By</h2>
        <ul className="space-y-3.5">
          {hostedBy.map(host => (
            <li key={host.id} className="flex items-center gap-2 font-[570]">
              <Image unoptimized src={host.avatarUrl} width={24} height={24} alt="" className="rounded-full" />
              <span>{host.name}</span>
              {host.socialLinks.x && (
                <a href={host.socialLinks.x} aria-label={host.name + ' on X'} className={socialLink + ' ml-auto'}>𝕏</a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={sectionHeading}>{going.totalCount} Going</h2>
        <div className="flex -space-x-2.5">
          {going.featured.map(person => (
            <Image unoptimized key={person.id} src={person.avatarUrl} alt={person.name} width={24} height={24} className="rounded-full ring-2 ring-[#f3f5f7]" />
          ))}
        </div>
        <p className="mt-2 text-sm text-[#5c6168]">{going.summaryText}</p>
      </section>

      <div className="flex flex-col items-start gap-2">
        <ContactHost />
        <ReportEvent />
      </div>
    </aside>
  );
}
