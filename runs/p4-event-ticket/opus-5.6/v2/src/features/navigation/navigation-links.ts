import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

interface NavigationLink {
  label: string;
  href: string;
  icon: LucideIcon;
  isActive: boolean;
}

export const NAVIGATION_LINKS: NavigationLink[] = [
  { label: 'Events', href: '/', icon: Ticket, isActive: true },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays, isActive: false },
  { label: 'Discover', href: '#discover', icon: Compass, isActive: false },
];

export const CREATE_EVENT_HREF = '#create-event';
