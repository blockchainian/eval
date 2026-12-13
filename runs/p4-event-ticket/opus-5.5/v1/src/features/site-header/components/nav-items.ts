import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  icon: LucideIcon;
  href?: string;
  note?: string;
}

export const navItems: NavItem[] = [
  { label: 'Events', icon: Ticket, href: '/' },
  {
    label: 'Calendars',
    icon: CalendarDays,
    note: 'Calendars you manage or follow will appear here soon.',
  },
  {
    label: 'Discover',
    icon: Compass,
    note: 'Discovering events nearby is coming soon.',
  },
];

export const createEventNote = 'Creating your own events is coming soon.';
