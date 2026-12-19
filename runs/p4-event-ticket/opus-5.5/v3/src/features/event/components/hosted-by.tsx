import Image from 'next/image';
import type { HostPerson } from '@/types/event';
import { cn } from '@/utils/cn';

type HostedByProps = {
  hosts: HostPerson[];
  className?: string;
};

export function HostedBy({ hosts, className }: HostedByProps) {
  return (
    <section aria-labelledby="hosted-by-heading" className={cn('border-t border-hairline pt-4', className)}>
      <h2 id="hosted-by-heading" className="text-sm font-semibold text-ink">
        Hosted By
      </h2>
      <ul className="mt-3 flex flex-col gap-1 max-md:gap-2">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-9 items-center gap-2.5">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="size-6 rounded-full object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{host.name}</span>
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="inline-flex size-8 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-control hover:text-ink max-md:size-11"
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

function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
    </svg>
  );
}
