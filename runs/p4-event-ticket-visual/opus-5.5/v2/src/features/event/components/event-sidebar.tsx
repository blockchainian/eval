import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { contactHost, submitEventReport } from '@/features/event/actions/event-actions';
import { FormDialog } from '@/features/event/components/form-dialog';
import { SectionHeading } from '@/features/event/components/section-heading';
import { SubscribeToggle } from '@/features/event/components/subscribe-toggle';
import { XLogo } from '@/features/event/components/x-logo';
import type { EventDetail } from '@/types/event';

type EventSidebarProps = Pick<EventDetail, 'presentedBy' | 'hostedBy' | 'going'>;

const quietLinkClass =
  'flex min-h-11 items-center self-start text-[15px] text-ink-tertiary transition-colors hover:text-ink md:min-h-7';

export function EventSidebar({ presentedBy, hostedBy, going }: EventSidebarProps) {
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Community">
        <div className="flex items-center gap-3">
          <Image
            src={presentedBy.logoUrl}
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-md"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-4 text-ink-tertiary">Presented by</p>
            <a
              href={presentedBy.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="group inline-flex min-h-11 items-center gap-1 text-[17px] leading-6 font-medium text-ink md:min-h-0"
            >
              {presentedBy.name}
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-ink-tertiary transition-colors group-hover:text-ink"
              />
            </a>
          </div>
          <SubscribeToggle
            communityName={presentedBy.name}
            isSubscribed={presentedBy.isSubscribed}
          />
        </div>
        <p className="mt-3 text-[15px] leading-[1.4] text-ink-secondary">{presentedBy.description}</p>
        <a
          href={presentedBy.websiteUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`${presentedBy.name} website`}
          className="mt-1 -ml-3 flex size-11 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:text-ink md:-ml-1 md:size-7"
        >
          <Globe aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
        </a>
      </section>

      <section aria-labelledby="hosts-heading">
        <SectionHeading id="hosts-heading">Hosted By</SectionHeading>
        <ul className="mt-2 flex flex-col">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex min-h-11 items-center gap-2.5 py-1 md:min-h-[38px]">
              <Image
                src={host.avatarUrl}
                alt=""
                width={24}
                height={24}
                className="size-6 rounded-full object-cover"
              />
              <span className="flex-1 text-base font-medium text-ink">{host.name}</span>
              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${host.name} on X`}
                  className="flex size-11 items-center justify-center rounded-full text-ink-tertiary transition-colors hover:text-ink md:-mr-1.5 md:size-7"
                >
                  <XLogo className="size-4" />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="going-heading">
        <SectionHeading id="going-heading">{going.totalCount} Going</SectionHeading>
        <ul aria-label="Featured attendees" className="mt-4 flex">
          {going.featured.map((person) => (
            <li key={person.id} className="-ml-1.5 first:ml-0">
              <Image
                src={person.avatarUrl}
                alt={person.name}
                title={person.name}
                width={24}
                height={24}
                className="size-6 rounded-full object-cover ring-2 ring-canvas"
              />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[15px] text-ink-secondary">{going.summaryText}</p>
      </section>

      <div className="flex flex-col gap-2 md:gap-1">
        <FormDialog
          trigger="Contact the Host"
          triggerClassName={quietLinkClass}
          title="Contact the Host"
          description="Send a message to the hosts of this event."
          field={{
            name: 'message',
            label: 'Message',
            type: 'textarea',
            placeholder: 'Write your message…',
          }}
          submitLabel="Send Message"
          action={contactHost}
        />
        <FormDialog
          trigger="Report Event"
          triggerClassName={quietLinkClass}
          title="Report Event"
          description="Let us know what is wrong with this event."
          field={{
            name: 'reason',
            label: 'Reason',
            type: 'textarea',
            placeholder: 'Describe the issue…',
          }}
          submitLabel="Submit Report"
          action={submitEventReport}
        />
      </div>
    </div>
  );
}
