import { Globe } from 'lucide-react';
import Image from 'next/image';
import { SectionHeading } from '@/features/event/components/section-heading';
import type { HostPerson } from '@/types/event';

const socialLinkClassName =
  'flex size-11 items-center justify-center rounded-lg text-tertiary hover:text-primary lg:size-6';

interface EventHostsProps {
  hosts: HostPerson[];
}

export function EventHosts({ hosts }: EventHostsProps) {
  return (
    <section aria-labelledby="event-hosts-heading">
      <SectionHeading id="event-hosts-heading">Hosted By</SectionHeading>

      <ul className="mt-2 grid gap-2 lg:mt-4 lg:gap-3.5">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-11 items-center gap-2 lg:min-h-6">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="size-6 rounded-full"
            />
            <span className="mr-auto min-w-0 truncate text-base/6 font-medium">{host.name}</span>

            {host.socialLinks.website && (
              <a
                href={host.socialLinks.website}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} website`}
                className={socialLinkClassName}
              >
                <Globe aria-hidden className="size-4" />
              </a>
            )}
            {host.socialLinks.x && (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} on X`}
                className={`${socialLinkClassName} -mr-3 lg:-mr-1`}
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-current">
                  <path d="M18.244 2.250h3.308l-7.227 8.260 8.502 11.240H16.170l-5.214-6.817L4.990 21.750H1.680l7.730-8.835L1.254 2.250H8.080l4.713 6.231zm-1.161 17.520h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
