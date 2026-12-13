import Image from 'next/image';
import type { HostPerson } from '@/types/event';

interface HostedBySectionProps {
  hosts: HostPerson[];
}

export function HostedBySection({ hosts }: HostedBySectionProps) {
  return (
    <section
      aria-labelledby="hosted-by-heading"
      className="border-t border-[rgba(19,21,23,0.08)] pt-4"
    >
      <h2
        id="hosted-by-heading"
        className="text-[13px] font-medium text-[#5c6168]"
      >
        Hosted By
      </h2>

      <ul className="mt-3 space-y-2.5">
        {hosts.map((host) => (
          <li
            key={host.id}
            className="flex items-center justify-between gap-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative size-7 shrink-0 overflow-hidden rounded-full ring-1 ring-[rgba(19,21,23,0.08)]">
                <Image
                  src={host.avatarUrl}
                  alt={host.name}
                  width={28}
                  height={28}
                  className="size-full object-cover"
                />
              </div>
              <span className="truncate text-[14px] font-medium text-[#131517]">
                {host.name}
              </span>
            </div>

            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${host.name} on X`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-[#878c94] transition-colors hover:bg-[rgba(19,21,23,0.06)] hover:text-[#131517] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none md:size-7"
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="currentColor"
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
