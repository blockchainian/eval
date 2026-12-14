import Image from 'next/image';
import type { HostPerson } from '@/types/event';

interface HostsSectionProps {
  hosts: HostPerson[];
}

function XSocialIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-3.5"
      aria-hidden="true"
    >
      <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
      <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
    </svg>
  );
}

export function HostsSection({ hosts }: HostsSectionProps) {
  return (
    <section aria-labelledby="hosted-by-heading" className="mt-6">
      <h2
        id="hosted-by-heading"
        className="border-b border-[var(--border-subtle)] pb-2 text-[13px] font-medium text-[var(--text-secondary)]"
      >
        Hosted By
      </h2>

      <ul className="mt-3 flex flex-col gap-2.5">
        {hosts.map((host) => (
          <li
            key={host.id}
            className="flex items-center justify-between gap-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative size-6 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10">
                <Image
                  src={host.avatarUrl}
                  alt={host.name}
                  width={24}
                  height={24}
                  className="size-full object-cover"
                />
              </div>
              <span className="truncate text-[14px] font-medium text-[var(--text-primary)]">
                {host.name}
              </span>
            </div>

            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visit ${host.name} on X`}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-colors hover:bg-black/[0.05] hover:text-[var(--text-primary)] md:size-7"
              >
                <XSocialIcon />
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
