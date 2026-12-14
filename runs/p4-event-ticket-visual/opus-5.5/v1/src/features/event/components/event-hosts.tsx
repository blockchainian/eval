import Image from 'next/image';
import { SectionHeading } from '@/components/section-heading';
import { XLogo } from '@/features/event/components/x-logo';
import type { HostPerson } from '@/types/event';

interface EventHostsProps {
  hosts: HostPerson[];
}

export function EventHosts({ hosts }: EventHostsProps) {
  return (
    <section aria-labelledby="hosted-by-heading">
      <SectionHeading id="hosted-by-heading">Hosted By</SectionHeading>
      <ul className="mt-3 flex flex-col gap-2 md:gap-1.5">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-8 items-center gap-2.5 max-md:min-h-11">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 rounded-full object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{host.name}</span>
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} on X`}
                className="-mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/20 max-md:-mr-3 max-md:size-11"
              >
                <XLogo className="size-[18px]" />
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
