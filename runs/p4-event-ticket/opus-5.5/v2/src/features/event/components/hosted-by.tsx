import Image from 'next/image';
import type { HostPerson } from '@/types/event';

export function HostedBy({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section aria-labelledby="hosted-by-heading" className="border-t border-hairline pt-4">
      <h2 id="hosted-by-heading" className="mb-3 text-sm font-semibold text-ink-secondary">
        Hosted By
      </h2>
      <ul className="space-y-1">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-11 items-center gap-2.5 md:min-h-9">
            <Image
              src={host.avatarUrl}
              alt=""
              width={28}
              height={28}
              className="size-7 shrink-0 rounded-full object-cover ring-1 ring-black/5"
            />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{host.name}</span>
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-control hover:text-ink md:size-8"
              >
                <XLogo />
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-3.5" fill="currentColor">
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" />
    </svg>
  );
}
