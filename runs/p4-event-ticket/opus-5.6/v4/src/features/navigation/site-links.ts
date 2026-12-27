import { Compass, Ticket } from 'lucide-react';
import type { ComponentType } from 'react';
import { CalendarDotsIcon } from '@/features/navigation/components/calendar-dots-icon';

interface SiteLink {
  label: string;
  href: string;
  Icon: ComponentType<{ className?: string }>;
}

export const primarySiteLinks: SiteLink[] = [
  { label: 'Events', href: '#events', Icon: Ticket },
  { label: 'Calendars', href: '#calendars', Icon: CalendarDotsIcon },
  { label: 'Discover', href: '#discover', Icon: Compass },
];

export function formatNotificationsLabel(unreadNotificationCount: number): string {
  return unreadNotificationCount > 0
    ? `Notifications, ${unreadNotificationCount} unread`
    : 'Notifications';
}
