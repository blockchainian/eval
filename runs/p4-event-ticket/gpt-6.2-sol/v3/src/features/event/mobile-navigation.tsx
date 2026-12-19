'use client';

import { Menu } from '@base-ui/react/menu';
import { Menu as MenuIcon, Plus } from 'lucide-react';
import { createEventUrl, secondaryNavigation } from './navigation-links';

export function MobileNavigation() {
  return (
    <Menu.Root>
      <Menu.Trigger className="header-icon mobile-menu-trigger" aria-label="Menu">
        <MenuIcon size={21} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={8} className="header-menu-positioner">
          <Menu.Popup className="header-menu" aria-label="Navigation">
            {secondaryNavigation.map(({ label, href, icon: Icon }) => (
              <Menu.LinkItem key={href} href={href} closeOnClick>
                <Icon size={17} aria-hidden="true" />
                {label}
              </Menu.LinkItem>
            ))}
            <Menu.LinkItem href={createEventUrl} target="_blank" rel="noopener noreferrer" closeOnClick>
              <Plus size={17} aria-hidden="true" />
              Create Event
            </Menu.LinkItem>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
