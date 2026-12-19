import Image from 'next/image';
import { SectionHeading } from '@/features/event/components/section-heading';
import type { HostPerson } from '@/types/event';

function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.48 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.73H5.58l11.09 14.44Z" />
    </svg>
  );
}

export function EventHosts({ hosts }: { hosts: HostPerson[] }) {
  return (
    <section aria-labelledby="hosted-by-heading" className="flex flex-col">
      <SectionHeading id="hosted-by-heading">Hosted By</SectionHeading>
      <ul className="mt-2.5 flex flex-col">
        {hosts.map((host) => (
          <li key={host.id} className="flex min-h-11 items-center gap-2 md:min-h-[38px]">
            <Image
              src={host.avatarUrl}
              alt=""
              width={24}
              height={24}
              className="size-6 shrink-0 rounded-full object-cover"
            />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">
              {host.name}
            </span>
            {host.socialLinks.x ? (
              <a
                href={host.socialLinks.x}
                target="_blank"
                rel="noreferrer"
                aria-label={`${host.name} on X`}
                className="-mr-3 flex size-11 items-center justify-center rounded-lg text-ink-tertiary outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-ink/25 md:-mr-2 md:size-9"
              >
                <XLogo className="size-4" />
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
