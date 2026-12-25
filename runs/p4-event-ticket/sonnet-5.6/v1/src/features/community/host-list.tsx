import { Globe } from 'lucide-react';
import Image from 'next/image';
import type { HostPerson } from '@/types/event';

const socialLinkClassName = 'inline-flex size-11 items-center justify-center text-muted hover:text-ink md:size-6';

export function HostList({ hosts }: { hosts: HostPerson[] }) {
  return (
    <ul className="flex flex-col gap-2 md:gap-3.5">
      {hosts.map((host) => (
        <li key={host.id} className="flex min-h-11 items-center gap-2.5 md:min-h-6">
          <Image src={host.avatarUrl} alt="" width={24} height={24} className="size-6 rounded-full object-cover" />
          <span className="min-w-0 flex-1 truncate text-base leading-6 font-medium">{host.name}</span>

          <span className="flex gap-2">
            {host.socialLinks.website ? (
              <a
                href={host.socialLinks.website}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} website`}
                className={socialLinkClassName}
              >
                <Globe aria-hidden className="size-4" />
              </a>
            ) : null}
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} on X`}
                className={socialLinkClassName}
              >
                <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-3.5">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
