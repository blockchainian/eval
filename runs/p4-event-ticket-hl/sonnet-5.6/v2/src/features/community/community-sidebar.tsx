import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { FormDialog } from '@/components/form-dialog';
import { submitEventReport, submitHostMessage } from '@/features/community/community-actions';
import { HostList } from '@/features/community/host-list';
import { SubscribeToggle } from '@/features/community/subscribe-toggle';
import type { EventDetail } from '@/types/event';

const sectionHeadingClassName = 'border-b border-line pb-2 text-sm leading-5 font-medium text-soft';
const footerTriggerClassName = 'min-h-11 min-w-11 cursor-pointer text-left text-sm leading-5 font-medium text-muted hover:text-ink md:min-h-0';

export function CommunitySidebar({ event }: { event: EventDetail }) {
  const { presentedBy, hostedBy, going } = event;

  return (
    <aside aria-label="Community and hosts" className="md:pt-2">
      {/* Presenting community */}
      <div className="flex items-center gap-3">
        <Image src={presentedBy.logoUrl} alt="" width={32} height={32} className="size-8 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="text-xs leading-4 text-soft">Presented by</p>
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 max-w-full items-center gap-1 text-base leading-[22px] font-semibold md:min-h-0"
          >
            <span className="truncate">{presentedBy.name}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
          </a>
        </div>
        <SubscribeToggle communityName={presentedBy.name} isSubscribed={presentedBy.isSubscribed} />
      </div>

      <p className="mt-3 text-sm leading-[21px] text-soft">{presentedBy.description}</p>
      <a
        href={presentedBy.websiteUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`${presentedBy.name} website`}
        className="mt-2.5 flex size-11 items-center text-muted hover:text-ink md:size-4"
      >
        <Globe aria-hidden className="size-4" />
      </a>

      {/* Hosts */}
      <section className="mt-7">
        <h2 className={sectionHeadingClassName}>Hosted By</h2>
        <div className="mt-4">
          <HostList hosts={hostedBy} />
        </div>
      </section>

      {/* Attendees */}
      <section className="mt-[26px]">
        <h2 className={sectionHeadingClassName}>{going.totalCount} Going</h2>
        <div aria-hidden className="mt-4 flex">
          {going.featured.map((attendee) => (
            <Image
              key={attendee.id}
              src={attendee.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="-ml-2.5 size-6 rounded-full object-cover ring-2 ring-canvas first:ml-0"
            />
          ))}
        </div>
        <p className="mt-2 text-sm leading-5 text-soft">{going.summaryText}</p>
      </section>

      {/* Host contact and reporting */}
      <div className="mt-[22px] flex flex-col items-start gap-2">
        <FormDialog
          triggerContent="Contact the Host"
          triggerClassName={footerTriggerClassName}
          title="Contact the Host"
          description="Send a message to the event hosts."
          fieldName="message"
          fieldLabel="Message"
          fieldType="textarea"
          submitLabel="Send Message"
          submitForm={submitHostMessage}
        />
        <FormDialog
          triggerContent="Report Event"
          triggerClassName={footerTriggerClassName}
          title="Report Event"
          description="Tell us what is wrong with this event."
          fieldName="reason"
          fieldLabel="Reason"
          fieldType="textarea"
          submitLabel="Submit Report"
          submitForm={submitEventReport}
        />
      </div>
    </aside>
  );
}
