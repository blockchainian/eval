import { CalendarDays, Compass, Ticket } from 'lucide-react';
import type { NavItem } from '@/features/navigation/nav-items';

const ICONS = {
  events: Ticket,
  calendars: CalendarDays,
  discover: Compass,
} satisfies Record<NavItem['icon'], unknown>;

export function NavIcon({ icon }: { icon: NavItem['icon'] }) {
  const Icon = ICONS[icon];
  return <Icon aria-hidden className="size-4" strokeWidth={1.75} />;
}
