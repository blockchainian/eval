'use client';

import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Menu } from 'lucide-react';

export function MobileMenu({ unread }: { unread: number }) {
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger className="mobile-menu-trigger" aria-label="Navigation menu">
        <Menu size={21} aria-hidden />
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        <BaseMenu.Positioner sideOffset={8} align="end" className="mobile-menu-positioner">
          <BaseMenu.Popup className="mobile-menu">
            <BaseMenu.LinkItem href="/">Events</BaseMenu.LinkItem>
            <BaseMenu.LinkItem href="https://lu.ma/calendars">Calendars</BaseMenu.LinkItem>
            <BaseMenu.LinkItem href="https://lu.ma/discover">Discover</BaseMenu.LinkItem>
            <BaseMenu.LinkItem href="https://lu.ma/create">Create Event</BaseMenu.LinkItem>
            <BaseMenu.LinkItem href="https://lu.ma/discover">Search</BaseMenu.LinkItem>
            <BaseMenu.LinkItem href="https://lu.ma/notifications">Notifications ({unread} unread)</BaseMenu.LinkItem>
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
