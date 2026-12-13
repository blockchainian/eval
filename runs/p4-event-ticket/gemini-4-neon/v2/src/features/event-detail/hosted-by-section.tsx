import Image from 'next/image';
import type { HostPerson } from '@/types/event';

interface HostedBySectionProps {
  hosts: HostPerson[];
}

export function HostedBySection({ hosts }: HostedBySectionProps) {
  return (
    <section
      aria-labelledby="hosted-by-heading"
      className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-4"
    >
      <h2
        id="hosted-by-heading"
        className="text-xs font-semibold tracking-tight text-[var(--text-secondary)]"
      >
        Hosted By
      </h2>

      <ul className="flex flex-col gap-2.5">
        {hosts.map((host) => (
          <li
            key={host.id}
            className="flex items-center justify-between gap-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Image
                src={host.avatarUrl}
                alt={host.name}
                width={28}
                height={28}
                className="size-7 shrink-0 rounded-full object-cover ring-1 ring-black/10"
              />
              <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                {host.name}
              </span>
            </div>

            {host.socialLinks.x && (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-black/5 hover:text-[var(--text-primary)] md:size-7"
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
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
