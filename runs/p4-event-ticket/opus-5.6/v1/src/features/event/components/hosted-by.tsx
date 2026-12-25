import Image from 'next/image';
import type { HostPerson } from '@/types/event';

export function HostedBy({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section aria-labelledby="hosted-by-heading" className="border-t border-hairline pt-4">
      <h2 id="hosted-by-heading" className="text-sm font-medium text-ink-secondary">
        Hosted By
      </h2>

      <ul className="mt-3 space-y-2">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-8 items-center gap-2.5 max-md:min-h-11">
            <Image
              src={host.avatarUrl}
              alt=""
              width={32}
              height={32}
              className="size-8 rounded-full"
            />
            <span className="min-w-0 flex-1 truncate font-medium text-ink">{host.name}</span>
            {host.socialLinks.x && (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="grid size-8 shrink-0 place-items-center rounded-full text-ink-secondary transition-colors outline-none hover:bg-control hover:text-ink focus-visible:ring-2 focus-visible:ring-neutral-900/70 active:bg-neutral-300 max-md:size-11"
              >
                <XLogo />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function XLogo() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-4">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}
