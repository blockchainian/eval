export interface NavItem {
  label: string;
  href: string;
  icon: 'events' | 'calendars' | 'discover';
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Events', href: '/', icon: 'events' },
  { label: 'Calendars', href: '/#calendars', icon: 'calendars' },
  { label: 'Discover', href: '/#discover', icon: 'discover' },
];

export const CREATE_EVENT_ITEM = { label: 'Create Event', href: '/#create' };
