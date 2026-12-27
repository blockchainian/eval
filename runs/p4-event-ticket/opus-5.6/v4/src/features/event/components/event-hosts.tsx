import { Globe } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { EventSectionHeading } from '@/features/event/components/event-section-heading';
import type { HostPerson } from '@/types/event';

interface EventHostsProps {
  hosts: HostPerson[];
}

export function EventHosts({ hosts }: EventHostsProps) {
  return (
    <section className="mt-[27px]">
      <EventSectionHeading>Hosted By</EventSectionHeading>

      <ul className="mt-[9px] flex flex-col gap-2 md:gap-0">
        {hosts.map((host) => (
          <li key={host.id} className="flex h-11 items-center gap-2 md:h-[38px]">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 rounded-full object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-base font-medium text-primary">
              {host.name}
            </span>

            {/* Pull the padded targets out so the icons align with the column edge. */}
            <div className="-mr-[15px] flex shrink-0 gap-2 md:-mr-[5px]">
              {host.socialLinks.x && (
                <HostSocialLink href={host.socialLinks.x} label={`${host.name} on X`}>
                  <XLogo />
                </HostSocialLink>
              )}
              {host.socialLinks.website && (
                <HostSocialLink
                  href={host.socialLinks.website}
                  label={`${host.name} website`}
                >
                  <Globe aria-hidden className="size-3.5" />
                </HostSocialLink>
              )}
            </div>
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
      rel="noopener noreferrer"
      aria-label={label}
      className="flex size-11 items-center justify-center rounded-sm text-icon-tertiary transition-colors outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-primary md:size-6"
    >
      {children}
    </a>
  );
}

function XLogo() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-3.5">
      <path d="M14.095 10.316 22.286 1h-1.94L13.23 9.088 7.551 1H1l8.59 12.231L1 23h1.94l7.51-8.543L16.449 23H23l-8.905-12.684Zm-2.658 3.022-.872-1.218L3.64 2.432h2.98l5.59 7.821.869 1.219 7.265 10.166h-2.982l-5.926-8.3Z" />
    </svg>
  );
}
