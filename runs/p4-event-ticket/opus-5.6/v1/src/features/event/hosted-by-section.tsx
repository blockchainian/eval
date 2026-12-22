import Image from 'next/image';
import { buttonVariants } from '@/components/ui/button';
import type { HostPerson } from '@/types/event';
import { cn } from '@/utils/cn';

export function HostedBySection({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section aria-labelledby="hosted-by-heading" className="border-t border-hairline pt-4">
      <h2 id="hosted-by-heading" className="text-sm font-medium text-ink-muted">
        Hosted By
      </h2>

      <ul className="mt-2 flex flex-col max-md:gap-2">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-9 items-center gap-2.5 max-md:min-h-11">
            <Image
              src={host.avatarUrl}
              alt=""
              width={28}
              height={28}
              className="size-7 rounded-full"
            />
            <span className="min-w-0 flex-1 truncate font-medium">{host.name}</span>

            {host.socialLinks.x && (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className={cn(buttonVariants({ variant: 'ghost', size: 'icon' }), '-mr-2.5')}
              >
                <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="currentColor">
                  <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.65l-5.22-6.82-5.96 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23Zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64Z" />
                </svg>
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
