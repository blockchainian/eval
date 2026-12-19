import { Globe } from 'lucide-react';
import Image from 'next/image';
import { SectionHeading } from '@/features/event-detail/components/section-heading';
import { XLogo } from '@/features/event-detail/components/x-logo';
import type { HostPerson } from '@/types/event';

const socialLinkClassName =
  'tap-target inline-flex size-6 items-center justify-center rounded-full text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20';

export function EventHosts({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section aria-labelledby="hosts-heading">
      <SectionHeading id="hosts-heading">Hosted By</SectionHeading>
      <ul className="mt-3 flex flex-col gap-1.5 md:gap-3.5">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-6 items-center gap-2.5">
            <Image src={host.avatarUrl} alt="" width={24} height={24} className="size-6 rounded-full" />
            <span className="flex-1 truncate text-base font-medium tracking-[-0.01em] text-ink">{host.name}</span>
            <span className="flex gap-2">
              {host.socialLinks.website && (
                <a
                  href={host.socialLinks.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name}'s website`}
                  className={socialLinkClassName}
                >
                  <Globe className="size-[18px]" aria-hidden />
                </a>
              )}
              {host.socialLinks.x && (
                <a
                  href={host.socialLinks.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${host.name} on X`}
                  className={socialLinkClassName}
                >
                  <XLogo className="size-[18px]" />
                </a>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
