import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  current: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Events', href: '/', icon: Ticket, current: true },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays, current: false },
  { label: 'Discover', href: '#discover', icon: Compass, current: false },
];

export const CREATE_EVENT_HREF = '#create-event';
