import Image from 'next/image';
import { XLogo } from '@/components/icons/x-logo';
import { Section } from '@/components/ui/section';
import type { HostPerson } from '@/types/event';

export function HostedBySection({ hosts }: { hosts: HostPerson[] }) {
  return (
    <Section id="hosted-by" heading="Hosted By">
      <ul className="flex flex-col gap-2">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-9 items-center gap-2.5 max-md:min-h-11">
            <Image
              src={host.avatarUrl}
              alt=""
              width={32}
              height={32}
              className="size-8 shrink-0 rounded-full object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{host.name}</span>

            {host.socialLinks.x && (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-control hover:text-primary max-md:size-11"
              >
                <XLogo className="size-3.5" />
              </a>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
