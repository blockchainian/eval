import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { TextSubmissionDialog } from '@/components/text-submission-dialog';
import { submitEventReport, submitHostMessage } from '@/features/community/community-actions';
import { CommunitySubscriptionToggle } from '@/features/community/community-subscription-toggle';
import type { AttendeeSummary, CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';
import { cn } from '@/utils/cn';

const focusRingClassName =
  'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/60';

interface CommunitySidebarProps {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}

export function CommunitySidebar({ community, hosts, going }: CommunitySidebarProps) {
  const eventDialogTriggerClassName = cn(
    focusRingClassName,
    'text-left text-sm/[21px] font-medium text-tertiary hover:text-primary max-md:min-h-11 max-md:min-w-11',
  );

  return (
    <div className="flex flex-col gap-[26px]">
      <CommunityOverview community={community} />

      <SidebarSection heading="Hosted By">
        <ul className="flex flex-col gap-3.5">
          {hosts.map((host) => (
            <HostListItem key={host.id} host={host} />
          ))}
        </ul>
      </SidebarSection>

      <SidebarSection heading={`${going.totalCount} Going`}>
        <AttendeeAvatarStack attendees={going.featured} />
        <p className="mt-2 text-sm/[21px] text-secondary">{going.summaryText}</p>
      </SidebarSection>

      {/* Event dialogs */}
      <div className="-mt-1 flex flex-col items-start gap-[7px] max-md:gap-2">
        <TextSubmissionDialog
          triggerContent="Contact the Host"
          triggerClassName={eventDialogTriggerClassName}
          title="Contact the Host"
          description="Send a message to the event host."
          fieldLabel="Message"
          fieldType="textarea"
          submitLabel="Send message"
          successMessage="Message sent to the host."
          submitAction={submitHostMessage}
        />

        <TextSubmissionDialog
          triggerContent="Report Event"
          triggerClassName={eventDialogTriggerClassName}
          title="Report Event"
          description="Tell us what is wrong with this event."
          fieldLabel="Reason"
          fieldType="textarea"
          submitLabel="Submit report"
          successMessage="Report submitted."
          submitAction={submitEventReport}
        />
      </div>
    </div>
  );
}

function CommunityOverview({ community }: { community: CommunityInfo }) {
  return (
    <section aria-label={community.name}>
      {/* Identity and subscription */}
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 rounded-lg"
        />

        <div className="min-w-0 flex-1">
          <p className="text-[13px]/4 text-secondary">Presented by</p>
          {/* The negative margin keeps the taller mobile tap target from shifting the layout. */}
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(
              focusRingClassName,
              'flex w-fit max-w-full items-center gap-1 font-medium text-primary max-md:-my-2.5 max-md:h-11',
            )}
          >
            <span className="truncate">{community.name}</span>
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
          </a>
        </div>

        <CommunitySubscriptionToggle
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-3 text-sm/[21px] text-secondary">{community.description}</p>

      <SidebarIconLink
        href={community.websiteUrl}
        label="Community website"
        className="mt-2.5 max-md:mt-0 max-md:-mb-3.5 max-md:-ml-3.5"
      >
        <Globe aria-hidden="true" className="size-4" />
      </SidebarIconLink>
    </section>
  );
}

function SidebarSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 border-b border-hairline pb-2 text-sm/[21px] font-medium text-secondary">
        {heading}
      </h2>
      {children}
    </section>
  );
}

function HostListItem({ host }: { host: HostPerson }) {
  const { x: xProfileUrl, website: hostWebsiteUrl } = host.socialLinks;

  return (
    <li className="flex items-center gap-2 max-md:min-h-11">
      <Image
        src={host.avatarUrl}
        alt=""
        width={24}
        height={24}
        className="size-6 shrink-0 rounded-full object-cover"
      />
      <span className="min-w-0 flex-1 truncate font-medium text-primary">{host.name}</span>

      {hostWebsiteUrl && (
        <SidebarIconLink href={hostWebsiteUrl} label={`${host.name}'s website`}>
          <Globe aria-hidden="true" className="size-4" />
        </SidebarIconLink>
      )}
      {xProfileUrl && (
        <SidebarIconLink href={xProfileUrl} label={`${host.name} on X`}>
          <XBrandIcon />
        </SidebarIconLink>
      )}
    </li>
  );
}

interface SidebarIconLinkProps {
  href: string;
  label: string;
  className?: string;
  children: ReactNode;
}

function SidebarIconLink({ href, label, className, children }: SidebarIconLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className={cn(
        focusRingClassName,
        'flex size-4 shrink-0 items-center justify-center text-tertiary hover:text-primary max-md:size-11',
        className,
      )}
    >
      {children}
    </a>
  );
}

function AttendeeAvatarStack({ attendees }: { attendees: AttendeeSummary[] }) {
  return (
    <ul className="flex">
      {attendees.map((attendee) => (
        <li key={attendee.id} className="-ml-2.5 rounded-full ring-2 ring-canvas first:ml-0">
          <Image
            src={attendee.avatarUrl}
            alt={attendee.name}
            width={24}
            height={24}
            className="size-6 rounded-full object-cover"
          />
        </li>
      ))}
    </ul>
  );
}

// Lucide does not ship brand icons.
function XBrandIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3.5">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
