import { Globe } from 'lucide-react';
import Image from 'next/image';
import { XLogoIcon } from '@/components/icons/event-icons';
import { SectionHeading } from '@/components/ui/section-heading';
import type { HostPerson } from '@/types/event';

const SOCIAL_LINK_CLASS_NAME =
  'flex size-6 items-center justify-center rounded text-tertiary outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/70 max-md:size-11';

export function HostList({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section className="mt-[27px]">
      <SectionHeading>Hosted By</SectionHeading>

      <ul className="mt-4 flex flex-col gap-3.5 max-md:gap-2">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-6 items-center gap-2 max-md:min-h-11">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="size-6 rounded-full"
            />
            <span className="min-w-0 flex-1 truncate leading-6 font-medium">{host.name}</span>

            {host.socialLinks.website ? (
              <a
                href={host.socialLinks.website}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} website`}
                className={SOCIAL_LINK_CLASS_NAME}
              >
                <Globe aria-hidden="true" className="size-4" />
              </a>
            ) : null}
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} on X`}
                className={`-mr-1 max-md:-mr-3 ${SOCIAL_LINK_CLASS_NAME}`}
              >
                <XLogoIcon />
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
