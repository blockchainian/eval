import Image from 'next/image';
import type { EventDetail } from '@/types/event';

export function HostedBy({ event }: { event: EventDetail }) {
  return (
    <section className="border-t border-[var(--border-subtle)] pt-5">
      <h2 className="text-sm font-semibold text-[var(--text-secondary)]">Hosted By</h2>

      <ul className="mt-3 flex flex-col gap-2">
        {event.hostedBy.map((host) => (
          <li key={host.id} className="flex min-h-11 items-center gap-3 md:min-h-8">
            <Image
              src={host.avatarUrl}
              alt=""
              width={28}
              height={28}
              className="shrink-0 rounded-full"
            />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{host.name}</span>
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="inline-flex size-11 shrink-0 items-center justify-end text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] motion-reduce:transition-none md:size-8"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-3.5">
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
