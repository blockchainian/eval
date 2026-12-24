import { Bell, Search } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { MobileNavMenu } from '@/features/navigation/mobile-nav-menu';
import { primaryLinks } from '@/features/navigation/primary-links';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const iconButtonClassName = cn(
  buttonVariants({ variant: 'ghost', size: 'icon' }),
  'size-11 motion-reduce:transition-none md:size-9',
);

export function TopNavigation({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="flex h-16 w-full items-center gap-2 px-4 md:gap-4 md:px-6">
      {/* Brand */}
      <Link
        href="/"
        aria-label="Home"
        className="flex size-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] outline-none transition-colors hover:text-[var(--text-primary)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none md:size-8"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-5">
          <path d="M12 2c.9 5.8 4.2 9.1 10 10-5.8.9-9.1 4.2-10 10-.9-5.8-4.2-9.1-10-10 5.8-.9 9.1-4.2 10-10Z" />
        </svg>
      </Link>

      {/* Primary links */}
      <nav aria-label="Primary">
        <ul className="hidden items-center gap-1 md:flex">
          {primaryLinks.map(({ label, href, icon: LinkIcon, isCurrent }) => (
            <li key={label}>
              <Link
                href={href}
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  buttonVariants({ variant: 'ghost' }),
                  'text-[var(--text-secondary)] aria-[current=page]:text-[var(--text-primary)] motion-reduce:transition-none',
                )}
              >
                <LinkIcon aria-hidden="true" className="size-4" />
                {label}
              </Link>
            </li>
          ))}
        </ul>

        <MobileNavMenu />
      </nav>

      {/* Viewer tools */}
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden text-sm tabular-nums whitespace-nowrap text-[var(--text-secondary)] lg:inline">
          {viewer.clockDisplay}
        </span>

        <a
          href="#"
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'hidden text-[var(--text-primary)] motion-reduce:transition-none md:inline-flex',
          )}
        >
          Create Event
        </a>

        <button type="button" aria-label="Search" className={iconButtonClassName}>
          <Search aria-hidden="true" className="size-4" />
        </button>

        <button type="button" aria-label="Notifications" className={iconButtonClassName}>
          <Bell aria-hidden="true" className="size-4" />
        </button>

        <Image
          src={viewer.avatarUrl}
          alt={viewer.name}
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-full object-cover"
        />
      </div>
    </header>
  );
}
