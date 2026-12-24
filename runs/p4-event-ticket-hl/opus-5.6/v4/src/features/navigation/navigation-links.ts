import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

interface NavigationLink {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAVIGATION_LINKS: NavigationLink[] = [
  { label: 'Events', href: '/', icon: Ticket },
  { label: 'Calendars', href: '#community', icon: CalendarDays },
  { label: 'Discover', href: '#featured-singapore', icon: Compass },
];
