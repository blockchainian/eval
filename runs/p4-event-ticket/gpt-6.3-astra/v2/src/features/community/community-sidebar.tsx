import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { ContactHostDialog, ReportEventDialog } from '@/components/event-dialogs';
import type { CommunityInfo, EventDetail, EventGoingSummary, HostPerson } from '@/types/event';
import { SubscriptionButton } from './subscription-button';

type CommunitySidebarProps = Pick<EventDetail, 'presentedBy' | 'hostedBy' | 'going'>;

const sectionHeading = 'border-b border-black/[0.06] pb-2 font-semibold text-[#696c6e]';
const socialLink = 'flex size-11 items-center justify-center rounded-md text-[#a1a4a6] hover:text-black md:size-4';
const dialogTrigger = 'min-h-11 text-left font-semibold text-[#a1a4a6] hover:text-black md:min-h-0';

export function CommunitySidebar({ presentedBy, hostedBy, going }: CommunitySidebarProps) {
  return (
    <aside className="mt-6 flex min-w-0 flex-col gap-6 text-sm leading-[21px] tracking-[-0.015em]">
      <CommunityProfile community={presentedBy} />
      <EventHosts hosts={hostedBy} />
      <EventAttendees going={going} />

      <div className="flex flex-col items-start gap-2 md:gap-[7px]">
        <ContactHostDialog className={dialogTrigger}>Contact the Host</ContactHostDialog>
        <ReportEventDialog className={dialogTrigger}>Report Event</ReportEventDialog>
      </div>
    </aside>
  );
}

function CommunityProfile({ community }: { community: CommunityInfo }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <a href={community.websiteUrl} className="flex min-h-11 items-center gap-3 md:min-h-10">
          <Image src={community.logoUrl} alt="" width={32} height={32} className="rounded-lg" />
          <div>
            <p className="text-xs font-medium text-black/55">Presented by</p>
            <h2 className="flex items-center gap-0.5 text-base font-semibold">
              {community.name}
              <ChevronRight size={15} strokeWidth={2.5} className="text-black/30" />
            </h2>
          </div>
        </a>
        <SubscriptionButton isSubscribed={community.isSubscribed} />
      </div>

      <p className="my-3 text-[#696c6e]">{community.description}</p>
      <a href={community.websiteUrl} aria-label={`${community.name} website`} className={socialLink}>
        <Globe size={16} />
      </a>
    </section>
  );
}

function EventHosts({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section>
      <h2 className={sectionHeading}>Hosted By</h2>
      <ul className="mt-4 space-y-3.5">
        {hosts.map((host) => (
          <li key={host.id} className="flex items-center gap-2">
            <Image src={host.avatarUrl} alt="" width={24} height={24} className="rounded-full" />
            <span className="mr-auto text-base font-semibold">{host.name}</span>

            {host.socialLinks.website && (
              <a href={host.socialLinks.website} aria-label={`${host.name} website`} className={socialLink}>
                <Globe size={16} />
              </a>
            )}
            {host.socialLinks.x && (
              <a href={host.socialLinks.x} aria-label={`${host.name} on X`} className={socialLink}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path fillRule="evenodd" d="M1 1h6.8l5.7 7.6L20 1h2.7l-8 9.2L23.9 23h-6.8l-6.3-8.6L3.4 23H.7l8.9-10.2L1 1Zm3.7 1.8 13.4 18.4h2.1L6.9 2.8Z" />
                </svg>
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EventAttendees({ going }: { going: EventGoingSummary }) {
  return (
    <section>
      <h2 className={sectionHeading}>{going.totalCount} Going</h2>
      <div className="mt-4 mb-2 flex flex-wrap -space-x-2.5">
        {going.featured.map((attendee) => (
          <Image
            key={attendee.id}
            src={attendee.avatarUrl}
            alt={attendee.name}
            width={24}
            height={24}
            className="rounded-full ring-2 ring-(--surface-canvas)"
          />
        ))}
      </div>
      <p className="font-medium text-[#696c6e]">{going.summaryText}</p>
    </section>
  );
}
