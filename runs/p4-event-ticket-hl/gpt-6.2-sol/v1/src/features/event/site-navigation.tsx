import { CalendarDays, Compass, Ticket } from 'lucide-react';

export function SiteNavigation() {
  return (
    <>
      <a href="#event"><Ticket size={16} /> Events</a>
      <a href="/api/calendar" download><CalendarDays size={16} /> Calendars</a>
      <a href="#community"><Compass size={16} /> Discover</a>
    </>
  );
}
