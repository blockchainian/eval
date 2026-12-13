import Image from 'next/image';
import { Globe } from 'lucide-react';
import { XLogo } from '@/features/event-detail/components/x-logo';
import type { HostPerson } from '@/types/event';

const socialLinkClassName =
  'inline-flex size-11 items-center justify-center rounded-full text-ink-tertiary transition-colors outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/30 md:size-8';

export function HostedBy({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section aria-labelledby="hosted-by-heading" className="border-t border-hairline pt-4">
      <h2 id="hosted-by-heading" className="text-sm font-medium text-ink-secondary">
        Hosted By
      </h2>
      <ul className="mt-2 flex flex-col">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-11 items-center gap-2.5 md:min-h-9">
            <Image
              src={host.avatarUrl}
              alt=""
              width={28}
              height={28}
              className="size-7 shrink-0 rounded-full bg-control object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">
              {host.name}
            </span>
            {host.socialLinks.website ? (
              <a
                href={host.socialLinks.website}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name}'s website`}
                className={socialLinkClassName}
              >
                <Globe aria-hidden className="size-4" />
              </a>
            ) : null}
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className={socialLinkClassName}
              >
                <XLogo className="size-3.5" />
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
