import { ChevronRight, Globe } from 'lucide-react';
import Image from 'next/image';
import { HostContactDialog } from '@/features/event-detail/components/host-contact-dialog';
import { ReportEventDialog } from '@/features/event-detail/components/report-event-dialog';
import { SubscribeToggleButton } from '@/features/event-detail/components/subscribe-toggle-button';
import type { CommunityInfo, EventGoingSummary, HostPerson } from '@/types/event';

interface CommunitySidebarProps {
  eventSlug: string;
  eventTitle: string;
  presentedBy: CommunityInfo;
  hostedBy: HostPerson[];
  going: EventGoingSummary;
}

export function CommunitySidebar({
  eventSlug,
  eventTitle,
  presentedBy,
  hostedBy,
  going,
}: CommunitySidebarProps) {
  return (
    <aside className="flex flex-col">
      <section aria-label="Presented by community">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src={presentedBy.logoUrl}
              alt={`${presentedBy.name} logo`}
              width={36}
              height={36}
              className="size-9 shrink-0 rounded-lg object-cover ring-1 ring-black/10"
            />
            <div className="min-w-0">
              <p className="text-xs leading-tight text-[var(--text-secondary)]">
                Presented by
              </p>
              <a
                href={presentedBy.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:underline"
              >
                <span className="truncate">{presentedBy.name}</span>
                <ChevronRight
                  className="size-3.5 shrink-0 text-[var(--text-tertiary)]"
                  aria-hidden="true"
                />
              </a>
            </div>
          </div>

          <SubscribeToggleButton
            eventSlug={eventSlug}
            communityName={presentedBy.name}
            initialSubscribed={presentedBy.isSubscribed}
          />
        </div>

        <p className="mt-3 text-[13px] leading-[1.55] text-[var(--text-secondary)]">
          {presentedBy.description}
        </p>

        <div className="mt-2.5">
          <a
            href={presentedBy.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${presentedBy.name} website`}
            className="inline-flex size-11 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:size-7 md:justify-start md:hover:bg-transparent"
          >
            <Globe className="size-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section aria-labelledby="hosted-by-heading" className="mt-6">
        <h2
          id="hosted-by-heading"
          className="border-b border-[var(--border-subtle)] pb-2 text-[13px] font-medium text-[var(--text-secondary)]"
        >
          Hosted By
        </h2>

        <ul className="mt-3 flex flex-col gap-2.5">
          {hostedBy.map((host) => (
            <li
              key={host.id}
              className="flex items-center justify-between gap-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Image
                  src={host.avatarUrl}
                  alt={host.name}
                  width={24}
                  height={24}
                  className="size-6 shrink-0 rounded-full object-cover ring-1 ring-black/10"
                />
                <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] md:size-7 md:hover:bg-transparent"
                >
                  <svg
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    className="size-3.5"
                    aria-hidden="true"
                  >
                    <path d="M9.52 6.77 15.17.2h-1.34L8.92 5.9 5 .2H.48l5.93 8.63L.48 15.72h1.34l5.18-6.02 4.14 6.02h4.52L9.52 6.77Zm-1.83 2.13-.6-.86L2.3 1.21h2.06l3.86 5.52.6.86 5.02 7.18h-2.06L7.69 8.9Z" />
                  </svg>
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="going-heading" className="mt-6">
        <h2
          id="going-heading"
          className="border-b border-[var(--border-subtle)] pb-2 text-[13px] font-medium text-[var(--text-secondary)]"
        >
          {going.totalCount} Going
        </h2>

        <div className="mt-3 flex items-center -space-x-1.5">
          {going.featured.map((attendee) => (
            <Image
              key={attendee.id}
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={26}
              height={26}
              className="size-[26px] rounded-full object-cover ring-2 ring-[var(--surface-canvas)]"
            />
          ))}
        </div>

        <p className="mt-2.5 text-[13px] text-[var(--text-secondary)]">
          {going.summaryText}
        </p>
      </section>

      <div className="mt-6 flex flex-col items-start gap-2 md:gap-1.5">
        <HostContactDialog eventSlug={eventSlug} eventTitle={eventTitle} />
        <ReportEventDialog eventSlug={eventSlug} eventTitle={eventTitle} />
      </div>
    </aside>
  );
}
