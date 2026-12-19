import Image from 'next/image';
import { contactHost, reportEvent } from '@/features/event/actions';
import { SectionHeading } from '@/features/event/section-heading';
import { TextFormDialog } from '@/components/text-form-dialog';
import type { EventGoingSummary, HostPerson } from '@/types/event';

interface EventPeopleProps {
  hosts: HostPerson[];
  going: EventGoingSummary;
}

const supportLinkClassName =
  'flex min-h-11 items-center self-start text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] md:min-h-7';

/** Hosts, attendees and the contact / report actions in the sidebar. */
export function EventPeople({ hosts, going }: EventPeopleProps) {
  return (
    <div className="flex flex-col gap-8 md:gap-[18px]">
      <section aria-labelledby="hosts-heading">
        <SectionHeading id="hosts-heading">Hosted By</SectionHeading>
        <ul className="mt-2 flex flex-col gap-2 md:mt-[9px] md:gap-0">
          {hosts.map((host) => (
            <li key={host.id} className="flex min-h-11 items-center gap-2.5 md:min-h-[38px]">
              <Image
                src={host.avatarUrl}
                alt=""
                width={24}
                height={24}
                className="size-6 rounded-full"
              />
              <span className="flex-1 truncate text-base font-medium text-[var(--text-primary)]">
                {host.name}
              </span>
              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${host.name} on X`}
                  className="-mr-2.5 inline-flex size-11 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:text-[var(--text-primary)] md:size-8 md:-mr-1.5"
                >
                  <XLogo />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="going-heading" className="md:mt-[3px]">
        <SectionHeading id="going-heading">{going.totalCount} Going</SectionHeading>
        <ul className="mt-4 flex pl-1.5 md:mt-[17px]" aria-label="Featured attendees">
          {going.featured.map((person) => (
            <li key={person.id} className="-ml-1.5">
              <Image
                src={person.avatarUrl}
                alt={person.name}
                width={24}
                height={24}
                className="size-6 rounded-full ring-2 ring-[var(--surface-canvas)]"
              />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm leading-5 text-[var(--text-secondary)]">{going.summaryText}</p>
      </section>

      <div className="flex flex-col gap-2 md:gap-0">
        <TextFormDialog
          trigger="Contact the Host"
          triggerClassName={supportLinkClassName}
          title="Contact the Host"
          description="Your message goes straight to the event hosts."
          field={{
            name: 'message',
            label: 'Message',
            type: 'textarea',
            placeholder: 'Ask the hosts a question…',
          }}
          submitLabel="Send Message"
          action={contactHost}
        />
        <TextFormDialog
          trigger="Report Event"
          triggerClassName={supportLinkClassName}
          title="Report Event"
          description="Tell us what is wrong with this event. Reports are reviewed by our team."
          field={{
            name: 'reason',
            label: 'Reason',
            type: 'textarea',
            placeholder: 'Describe the problem…',
          }}
          submitLabel="Submit Report"
          action={reportEvent}
        />
      </div>
    </div>
  );
}

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />
    </svg>
  );
}
