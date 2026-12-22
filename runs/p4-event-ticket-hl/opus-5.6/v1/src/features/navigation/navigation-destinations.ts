import { CalendarDays, Compass, Ticket, type LucideIcon } from 'lucide-react';

interface NavigationDestination {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAVIGATION_DESTINATIONS: NavigationDestination[] = [
  { label: 'Events', href: '#events', icon: Ticket },
  { label: 'Calendars', href: '#calendars', icon: CalendarDays },
  { label: 'Discover', href: '#discover', icon: Compass },
];

export const CREATE_EVENT_HREF = '#create-event';
