import { Globe } from 'lucide-react';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { XLogoIcon } from '@/components/icons/x-logo-icon';
import { SectionHeading } from '@/components/ui/section-heading';
import type { HostPerson } from '@/types/event';

export function EventHosts({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section className="mt-[26px]">
      <SectionHeading>Hosted By</SectionHeading>

      <ul className="mt-4 flex flex-col gap-3.5 max-md:gap-2">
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
              <HostSocialLink
                href={host.socialLinks.website}
                label={`${host.name} website`}
                icon={<Globe aria-hidden="true" className="size-3.5" />}
              />
            )}
            {host.socialLinks.x && (
              <HostSocialLink
                href={host.socialLinks.x}
                label={`${host.name} on X`}
                icon={<XLogoIcon className="size-3.5" />}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function HostSocialLink({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      className="-mr-[5px] flex size-6 items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--text-primary)] max-md:-mr-[15px] max-md:size-11"
    >
      {icon}
    </a>
  );
}
