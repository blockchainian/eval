import { Calendars, Compass, Ticket, type LucideIcon } from 'lucide-react';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  isActive: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Events', href: '/', icon: Ticket, isActive: true },
  { label: 'Calendars', href: '/#calendars', icon: Calendars, isActive: false },
  { label: 'Discover', href: '/#discover', icon: Compass, isActive: false },
];

export const CREATE_EVENT_HREF = '/#create-event';
