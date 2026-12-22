import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

export interface NavigationLink {
  label: string;
  href: string;
  icon: LucideIcon;
  isCurrentPage: boolean;
}

export const navigationLinks: NavigationLink[] = [
  { label: 'Events', href: '/', icon: Ticket, isCurrentPage: true },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays, isCurrentPage: false },
  { label: 'Discover', href: '#discover', icon: Compass, isCurrentPage: false },
];
