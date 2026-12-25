import { CalendarDays, Compass, Layers, Sparkle } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ViewerProfile } from '@/types/event';
import { HeaderTools } from '@/features/event/header-tools';

export function SiteHeader({ viewer, eventTitle }: { viewer: ViewerProfile; eventTitle: string }) {
  return (
    <header className="relative z-10 border-b border-(--border-subtle)">
      <div className="mx-auto flex min-h-16 max-w-[1328px] items-center justify-between gap-2 px-4 md:gap-5 md:px-8">
        <div className="flex min-w-0 items-center gap-3 md:gap-6">
          <Link href="/" aria-label="Home" className="grid size-11 shrink-0 place-items-center rounded-lg transition-colors hover:bg-(--surface-control)">
            <Sparkle size={24} fill="currentColor" aria-hidden="true" />
          </Link>
          <nav aria-label="Primary navigation" className="hidden items-center gap-5 text-sm font-medium text-(--text-secondary) md:flex">
            <Link href="/" aria-current="page" className="flex min-h-11 items-center gap-1.5 text-(--text-primary)">
              <Layers size={16} aria-hidden="true" /> Events
            </Link>
            <a href="/api/calendar" className="flex min-h-11 items-center gap-1.5 transition-colors hover:text-(--text-primary)">
              <CalendarDays size={16} aria-hidden="true" /> Calendars
            </a>
            <a href="#about" className="flex min-h-11 items-center gap-1.5 transition-colors hover:text-(--text-primary)">
              <Compass size={16} aria-hidden="true" /> Discover
            </a>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <span className="mr-2 hidden text-sm text-(--text-secondary) tabular-nums md:inline">{viewer.clockDisplay}</span>
          <a href="https://luma.com/create" className="mr-1 hidden min-h-11 items-center rounded-lg px-3 text-sm font-semibold transition-colors hover:bg-(--surface-control) md:inline-flex">Create Event</a>
          <HeaderTools eventTitle={eventTitle} clockDisplay={viewer.clockDisplay} unreadNotifications={viewer.unreadNotifications} />
          <Image src={viewer.avatarUrl} alt={viewer.name} width={34} height={34} className="shrink-0 rounded-full" />
        </div>
      </div>
    </header>
  );
}
