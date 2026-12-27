import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { TextSubmissionDialog } from '@/components/text-submission-dialog';
import { reportEventReason, sendMessageToHost } from '@/features/event/event-actions';
import { SubscriptionToggle } from '@/features/event/subscription-toggle';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';

const sectionHeadingClassName =
  'border-b border-(--border-subtle) pb-2.5 text-sm font-semibold text-(--text-secondary)';

const socialLinkClassName =
  'inline-flex size-6 items-center justify-center text-(--text-tertiary) hover:text-(--text-primary) max-md:size-11';

const footerTriggerClassName =
  'inline-flex min-h-7 items-center text-sm font-medium text-(--text-tertiary) hover:text-(--text-primary) max-md:min-h-11';

interface EventSidebarProps {
  community: CommunityInfo;
  hosts: HostPerson[];
  going: EventGoingSummary;
}

export function EventSidebar({ community, hosts, going }: EventSidebarProps) {
  return (
    <div className="flex flex-col gap-6 md:gap-[21px]">
      <CommunityCard community={community} />

      <section>
        <h2 className={sectionHeadingClassName}>Hosted By</h2>
        <ul className="flex flex-col gap-3.5 pt-4 max-md:gap-2">
          {hosts.map((host) => (
            <HostRow key={host.id} host={host} />
          ))}
        </ul>
      </section>

      <section>
        <h2 className={sectionHeadingClassName}>{going.totalCount} Going</h2>
        <div aria-hidden="true" className="flex pt-4">
          {going.featured.map((attendee) => (
            <Image
              key={attendee.id}
              src={attendee.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="-ml-2.5 size-6 rounded-full ring-2 ring-(--surface-canvas) first:ml-0"
            />
          ))}
        </div>
        <p className="mt-3 text-sm text-(--text-secondary)">{going.summaryText}</p>
      </section>

      <div className="-mt-1 flex flex-col items-start max-md:gap-2">
        <TextSubmissionDialog
          triggerContent="Contact the Host"
          triggerClassName={footerTriggerClassName}
          title="Contact the Host"
          description="Your message goes to the event hosts."
          fieldLabel="Message"
          fieldType="textarea"
          submitLabel="Send Message"
          successMessage="Message sent to the host."
          submitText={sendMessageToHost}
        />
        <TextSubmissionDialog
          triggerContent="Report Event"
          triggerClassName={footerTriggerClassName}
          title="Report Event"
          description="Tell us what is wrong with this event."
          fieldLabel="Reason"
          fieldType="textarea"
          submitLabel="Submit Report"
          successMessage="Report submitted."
          submitText={reportEventReason}
        />
      </div>
    </div>
  );
}

function CommunityCard({ community }: { community: CommunityInfo }) {
  return (
    <section>
      <div className="flex items-center gap-3">
        <Image
          src={community.logoUrl}
          alt=""
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-md"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-(--text-tertiary)">Presented by</p>
          <a
            href={community.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-base font-semibold max-md:min-h-11"
          >
            {community.name}
            <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-(--text-tertiary)" />
          </a>
        </div>
        <SubscriptionToggle
          communityName={community.name}
          isSubscribed={community.isSubscribed}
        />
      </div>

      <p className="mt-4 text-sm leading-[21px] md:mt-[11px] text-(--text-secondary)">{community.description}</p>

      <a
        href={community.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${community.name} website`}
        className={`mt-2.5 md:mt-[7px] ${socialLinkClassName} justify-start`}
      >
        <Globe aria-hidden="true" className="size-4" />
      </a>
    </section>
  );
}

function HostRow({ host }: { host: HostPerson }) {
  const { website, x } = host.socialLinks;

  return (
    <li className="flex min-h-6 items-center gap-3 max-md:min-h-11">
      <Image
        src={host.avatarUrl}
        alt=""
        width={24}
        height={24}
        className="size-6 rounded-full"
      />
      <span className="min-w-0 flex-1 text-base font-medium">{host.name}</span>

      <span className="flex gap-2">
        {website && (
          <a
            href={website}
            target="_blank"
            rel="noreferrer"
            aria-label={`${host.name} website`}
            className={socialLinkClassName}
          >
            <Globe aria-hidden="true" className="size-4" />
          </a>
        )}
        {x && (
          <a
            href={x}
            target="_blank"
            rel="noreferrer"
            aria-label={`${host.name} on X`}
            className={socialLinkClassName}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-3.5">
              <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
            </svg>
          </a>
        )}
      </span>
    </li>
  );
}
