import Image from 'next/image';
import Link from 'next/link';
import { Bell, CalendarDays, Compass, Layers, Menu, Search, Sparkle } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { ViewerProfile } from '@/types/event';
import { cn } from '@/utils/cn';

const secondaryLinks = [
  { label: 'Events', href: '/', icon: Layers },
  { label: 'Calendars', href: '/api/calendar', icon: CalendarDays },
  { label: 'Discover', href: '#featured-singapore', icon: Compass },
];

export function EventNavigation({ viewer }: { viewer: ViewerProfile }) {
  const iconClass = cn(buttonVariants({ variant: 'ghost', size: 'icon' }), 'max-md:size-11');

  return (
    <header className="border-b border-[var(--border-subtle)]">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-4 sm:px-6">
        <Link href="/" aria-label="Home" className={iconClass}>
          <Sparkle size={24} fill="currentColor" />
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {secondaryLinks.map(({ label, href, icon: Icon }) => (
            <a key={label} href={href} aria-current={label === 'Events' ? 'page' : undefined}
              className={cn(buttonVariants({ variant: 'ghost' }), label === 'Events' && 'text-[var(--text-primary)]')}>
              <Icon size={16} /> {label}
            </a>
          ))}
        </nav>
        <details className="relative md:hidden">
          <summary aria-label="Menu" className={cn(iconClass, 'cursor-pointer list-none [&::-webkit-details-marker]:hidden')}>
            <Menu size={21} />
          </summary>
          <nav aria-label="Mobile navigation" className="absolute left-0 top-full z-10 mt-2 flex min-w-40 flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2">
            {secondaryLinks.map(({ label, href, icon: Icon }) => (
              <a key={label} href={href} aria-current={label === 'Events' ? 'page' : undefined}
                className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), 'justify-start')}>
                <Icon size={16} /> {label}
              </a>
            ))}
            <a href="https://luma.com/create" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Create Event</a>
          </nav>
        </details>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-sm tabular-nums text-[var(--text-secondary)] lg:inline">{viewer.clockDisplay}</span>
          <a href="https://luma.com/create" className={cn(buttonVariants({ variant: 'ghost' }), 'hidden md:inline-flex')}>Create Event</a>
          <details className="relative">
            <summary aria-label="Search" className={cn(iconClass, 'cursor-pointer list-none [&::-webkit-details-marker]:hidden')}><Search size={19} /></summary>
            <form action="https://luma.com/discover" className="absolute right-0 top-full z-10 mt-2 flex w-52 gap-2 rounded-xl border border-[var(--border-subtle)] bg-white p-2">
              <input name="q" type="search" aria-label="Search events" placeholder="Search events" className="min-h-11 min-w-0 flex-1 rounded-lg border border-neutral-400 px-2 text-sm" />
              <button type="submit" aria-label="Submit search" className={iconClass}><Search size={17} /></button>
            </form>
          </details>
          <details className="relative">
            <summary aria-label="Notifications" className={cn(iconClass, 'cursor-pointer list-none [&::-webkit-details-marker]:hidden')}><Bell size={19} /></summary>
            <p className="absolute right-0 top-full z-10 mt-2 w-52 rounded-xl border border-[var(--border-subtle)] bg-white p-3 text-sm tabular-nums">
              {viewer.unreadNotifications} unread notifications
            </p>
          </details>
          <Image src={viewer.avatarUrl} width={32} height={32} alt={viewer.name} className="rounded-full" />
        </div>
      </div>
    </header>
  );
}
