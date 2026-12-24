import { CalendarDays, Compass, Ticket } from 'lucide-react';

export const navigationLinks = [
  { label: 'Events', href: '/', Icon: Ticket, isActive: true },
  { label: 'Calendars', href: '/#calendars', Icon: CalendarDays, isActive: false },
  { label: 'Discover', href: '/#discover', Icon: Compass, isActive: false },
];
