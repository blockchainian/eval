import { CalendarDays, Compass } from 'lucide-react';
import { TicketStubIcon } from '@/components/icons/event-icons';

export const PRIMARY_NAVIGATION_LINKS = [
  { label: 'Events', href: '#events', Icon: TicketStubIcon },
  { label: 'Calendars', href: '#calendars', Icon: CalendarDays },
  { label: 'Discover', href: '#discover', Icon: Compass },
] as const;

export const CREATE_EVENT_LINK = { label: 'Create Event', href: '#create-event' } as const;
