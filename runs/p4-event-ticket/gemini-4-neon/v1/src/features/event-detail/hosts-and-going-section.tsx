import Image from 'next/image';
import { ContactHostDialog } from '@/features/event-detail/contact-host-dialog';
import { ReportEventDialog } from '@/features/event-detail/report-event-dialog';
import type { EventGoingSummary, HostPerson } from '@/types/event';

interface HostsAndGoingSectionProps {
  hostedBy: HostPerson[];
  going: EventGoingSummary;
}

function XSocialIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className="size-3.5"
      aria-hidden="true"
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function HostsAndGoingSection({
  hostedBy,
  going,
}: HostsAndGoingSectionProps) {
  return (
    <div className="space-y-6">
      <section aria-labelledby="hosted-by-heading">
        <h2
          id="hosted-by-heading"
          className="mb-3 border-b border-black/[0.08] pb-2 text-[13px] font-medium text-[#5c6168]"
        >
          Hosted By
        </h2>

        <ul className="space-y-2.5">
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
                  className="size-6 shrink-0 rounded-full object-cover"
                />
                <span className="truncate text-[13.5px] font-medium text-[#131517]">
                  {host.name}
                </span>
              </div>

              {host.socialLinks.x ? (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-[#5c6168] transition-colors hover:bg-black/[0.05] hover:text-[#131517] md:size-7"
                >
                  <XSocialIcon />
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="going-summary-heading">
        <h2
          id="going-summary-heading"
          className="mb-3 border-b border-black/[0.08] pb-2 text-[13px] font-medium text-[#5c6168]"
        >
          {going.totalCount} Going
        </h2>

        <div className="flex items-center -space-x-1.5">
          {going.featured.map((attendee) => (
            <Image
              key={attendee.id}
              src={attendee.avatarUrl}
              alt={attendee.name}
              width={24}
              height={24}
              className="size-6 rounded-full object-cover ring-2 ring-[var(--surface-canvas)]"
            />
          ))}
        </div>

        <p className="mt-2 text-[12.5px] text-[#5c6168]">{going.summaryText}</p>

        <div className="mt-5 flex flex-col items-start gap-2 md:gap-2">
          <ContactHostDialog />
          <ReportEventDialog />
        </div>
      </section>
    </div>
  );
}
