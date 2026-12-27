import { Globe } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { EventSectionHeading } from '@/features/event/components/event-section-heading';
import type { HostPerson } from '@/types/event';

export function EventHosts({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section>
      <EventSectionHeading>Hosted By</EventSectionHeading>

      <ul className="mt-[15px] flex flex-col gap-2 md:gap-3.5">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-11 items-center gap-2 md:min-h-6">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 rounded-full object-cover"
            />
            <span className="min-w-0 flex-1 text-base/6 font-medium tracking-tight text-primary">
              {host.name}
            </span>

            {host.socialLinks.website && (
              <HostSocialLink href={host.socialLinks.website} label={`${host.name} website`}>
                <Globe aria-hidden size={16} />
              </HostSocialLink>
            )}
            {host.socialLinks.x && (
              <HostSocialLink href={host.socialLinks.x} label={`${host.name} on X`}>
                <XLogoIcon />
              </HostSocialLink>
            )}
          </li>
        ))}
      </ul>
    </section>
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
      className="flex size-11 shrink-0 items-center justify-center text-icon-muted transition-colors hover:text-primary max-md:last:-mr-3.5 md:size-4"
    >
      {children}
    </a>
  );
}

function XLogoIcon() {
  return (
    <svg aria-hidden width={16} height={16} viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
