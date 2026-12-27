import { Globe } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { EventSection } from '@/features/event/components/event-section';
import type { HostPerson } from '@/types/event';

export function EventHosts({ hosts }: { hosts: HostPerson[] }) {
  return (
    <EventSection heading="Hosted By">
      <ul className="flex flex-col gap-3.5">
        {hosts.map((host) => (
          <li key={host.id} className="flex h-6 items-center gap-2 max-md:h-11">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="rounded-full"
            />
            <span className="min-w-0 flex-1 truncate font-medium">{host.name}</span>

            {host.socialLinks.website && (
              <HostSocialLink href={host.socialLinks.website} label={`${host.name}'s website`}>
                <Globe aria-hidden="true" className="size-4" />
              </HostSocialLink>
            )}
            {host.socialLinks.x && (
              <HostSocialLink href={host.socialLinks.x} label={`${host.name} on X`}>
                <XLogo />
              </HostSocialLink>
            )}
          </li>
        ))}
      </ul>
    </EventSection>
  );
}

interface HostSocialLinkProps {
  href: string;
  label: string;
  children: ReactNode;
}

function HostSocialLink({ href, label, children }: HostSocialLinkProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className="-mr-1 flex size-6 items-center justify-center rounded text-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-neutral-900/60 max-md:mr-0 max-md:size-11"
    >
      {children}
    </a>
  );
}

function XLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-4">
      <path d="M14.095 10.316 22.286 1h-1.94L13.23 9.088 7.551 1H1l8.59 12.231L1 23h1.94l7.51-8.543L16.45 23H23l-8.905-12.684Zm-2.658 3.022-.872-1.218L3.64 2.432h2.98l5.59 7.821.869 1.219 7.265 10.166h-2.982l-5.926-8.3Z" />
    </svg>
  );
}
