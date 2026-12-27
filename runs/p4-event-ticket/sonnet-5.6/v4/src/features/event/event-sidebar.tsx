import { Globe } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { sendMessageToHost, submitEventReport } from '@/features/event/actions';
import type { EventGoingSummary, HostPerson } from '@/types/event';

interface EventSidebarProps {
  hosts: HostPerson[];
  going: EventGoingSummary;
}

const sectionHeadingClassName = 'border-b border-subtle pb-2.5 text-sm font-medium text-secondary';

const socialLinkClassName =
  'flex size-11 items-center justify-center text-tertiary hover:text-primary md:size-6 md:justify-end';

const textActionClassName =
  'flex min-h-11 min-w-11 items-center rounded-sm text-sm font-medium text-tertiary outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-neutral-900/40 md:min-h-0';

export function EventSidebar({ hosts, going }: EventSidebarProps) {
  return (
    <div className="mt-6 flex flex-col">
      {/* Hosts */}
      <section>
        <h2 className={sectionHeadingClassName}>Hosted By</h2>
        <ul className="mt-3 flex flex-col gap-2 md:gap-3.5">
          {hosts.map((host) => (
            <HostRow key={host.id} host={host} />
          ))}
        </ul>
      </section>

      {/* Attendees */}
      <section className="mt-6">
        <h2 className={sectionHeadingClassName}>{going.totalCount} Going</h2>
        <div className="mt-4 flex -space-x-2.5">
          {going.featured.map((attendee) => (
            <Image
              key={attendee.id}
              src={attendee.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="relative size-6 rounded-full ring-2 ring-canvas"
            />
          ))}
        </div>
        <p className="mt-2.5 text-sm text-secondary">{going.summaryText}</p>
      </section>

      {/* Event actions */}
      <div className="mt-6 flex flex-col items-start gap-2">
        <FormDialog
          triggerContent="Contact the Host"
          triggerClassName={textActionClassName}
          title="Contact the Host"
          description="Your message is sent to the event hosts."
          fieldLabel="Message"
          fieldType="textarea"
          submitLabel="Send Message"
          successMessage="Message sent."
          submitAction={sendMessageToHost}
        />
        <FormDialog
          triggerContent="Report Event"
          triggerClassName={textActionClassName}
          title="Report Event"
          description="Tell us what is wrong with this event."
          fieldLabel="Reason"
          fieldType="textarea"
          submitLabel="Submit Report"
          successMessage="Report submitted."
          submitAction={submitEventReport}
        />
      </div>
    </div>
  );
}

function HostRow({ host }: { host: HostPerson }) {
  const { x: xProfileUrl, website: websiteUrl } = host.socialLinks;

  return (
    <li className="flex min-h-11 items-center gap-2 md:min-h-6">
      <Image src={host.avatarUrl} alt="" width={24} height={24} className="size-6 rounded-full" />
      <span className="mr-auto min-w-0 truncate text-base font-medium">{host.name}</span>

      {websiteUrl && (
        <a
          href={websiteUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`${host.name} website`}
          className={socialLinkClassName}
        >
          <Globe aria-hidden className="size-4" />
        </a>
      )}
      {xProfileUrl && (
        <a
          href={xProfileUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`${host.name} on X`}
          className={socialLinkClassName}
        >
          <XLogoIcon />
        </a>
      )}
    </li>
  );
}

function XLogoIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-3.5">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
