import Image from 'next/image';
import type { HostPerson } from '@/types/event';

interface HostListProps {
  hosts: HostPerson[];
}

export function HostList({ hosts }: HostListProps) {
  return (
    <section
      className="border-t border-[var(--border-subtle)] pt-5"
      aria-labelledby="hosted-by-heading"
    >
      <h2
        id="hosted-by-heading"
        className="text-xs font-medium text-[var(--text-secondary)]"
      >
        Hosted By
      </h2>

      <ul className="mt-3 space-y-2.5">
        {hosts.map((host) => (
          <li key={host.id} className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src={host.avatarUrl}
                alt={host.name}
                width={28}
                height={28}
                className="size-7 shrink-0 rounded-full object-cover"
              />
              <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                {host.name}
              </span>
            </div>

            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-control)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:min-h-8 md:min-w-8"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="size-3.5"
                  aria-hidden="true"
                >
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
