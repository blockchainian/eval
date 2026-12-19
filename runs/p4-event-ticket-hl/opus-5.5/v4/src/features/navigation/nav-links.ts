import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

export interface NavLink {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const SECONDARY_NAV_LINKS: NavLink[] = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays },
  { label: 'Discover', href: '#discover', icon: Compass },
];

export const CREATE_EVENT_HREF = '#create-event';
