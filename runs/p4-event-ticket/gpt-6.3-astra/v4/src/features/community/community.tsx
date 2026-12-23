import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import type { EventDetail } from '@/types/event';
import { contactHost, submitReport } from './actions';
import { FeedbackDialog } from './feedback-dialog';
import { SubscriptionButton } from './subscription-button';

const divider = 'border-t border-(--border-subtle) pt-4';
const externalIcon = 'inline-flex size-11 items-center justify-center rounded-full transition-colors hover:bg-black/5 active:bg-black/10 md:size-8';

export function Community({ event }: { event: EventDetail }) {
  const { presentedBy, hostedBy, going } = event;

  return (
    <aside className="grid gap-5 text-sm text-(--text-secondary)">
      <section>
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <Image
            src={presentedBy.logoUrl}
            alt=""
            width={44}
            height={44}
            className="rounded-xl"
          />
          <div>
            <p className="text-xs">Presented by</p>
            <h2 className="flex items-center gap-1 text-base font-semibold tracking-tight text-(--text-primary)">
              {presentedBy.name}
              <ChevronRight aria-hidden size={15} />
            </h2>
          </div>
          <SubscriptionButton isSubscribed={presentedBy.isSubscribed} />
        </div>

        <p className="mt-3 leading-relaxed">{presentedBy.description}</p>
        <a
          href={presentedBy.websiteUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${presentedBy.name} website`}
          className={`${externalIcon} mt-1 -ml-3 md:-ml-2`}
        >
          <Globe size={17} />
        </a>
      </section>

      <section className={divider}>
        <h2 className="font-semibold">Hosted By</h2>
        <ul className="mt-3 grid gap-2">
          {hostedBy.map((host) => (
            <li key={host.id} className="flex min-h-8 items-center gap-2.5">
              <Image src={host.avatarUrl} alt="" width={26} height={26} className="rounded-full" />
              <span className="font-medium text-(--text-primary)">{host.name}</span>

              {host.socialLinks.x && (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className={`${externalIcon} ml-auto`}
                >
                  <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.9 2h3.4l-7.5 8.6L23.6 22h-6.9l-5.4-7.1L5.1 22H1.7l8-9.2L1.2 2h7.1l4.9 6.5L18.9 2Zm-1.2 18h1.9L7.3 3.9h-2L17.7 20Z" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={divider}>
        <h2 className="font-semibold tabular-nums">{going.totalCount} Going</h2>
        <div className="my-3 flex -space-x-1.5">
          {going.featured.map((attendee) => (
            <Image
              key={attendee.id}
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={32}
              height={32}
              className="rounded-full ring-2 ring-(--surface-canvas)"
            />
          ))}
        </div>
        <p>{going.summaryText}</p>
      </section>

      <div className="grid justify-items-start gap-2 md:gap-1">
        <FeedbackDialog
          title="Contact the Host"
          fieldLabel="Message"
          submitLabel="Send Message"
          submitAction={contactHost}
          confirmation="Message sent."
        />
        <FeedbackDialog
          title="Report Event"
          fieldLabel="Reason"
          submitLabel="Submit Report"
          submitAction={submitReport}
          confirmation="Report submitted."
        />
      </div>
    </aside>
  );
}
