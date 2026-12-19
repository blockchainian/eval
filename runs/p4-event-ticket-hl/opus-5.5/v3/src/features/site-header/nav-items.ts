import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { label: 'Events', href: '/events', icon: Ticket },
  { label: 'Calendars', href: '/calendars', icon: CalendarDays },
  { label: 'Discover', href: '/discover', icon: Compass },
];

export const CREATE_EVENT_HREF = '/create';
