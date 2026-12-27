'use client';

import { Menu } from '@base-ui/react/menu';
import { Bell, CirclePlus, Menu as MenuIcon, Search } from 'lucide-react';
import { formatNotificationsLabel, primarySiteLinks } from '@/features/navigation/site-links';

export function SiteMenu({
  clockDisplay,
  unreadNotificationCount,
}: {
  clockDisplay: string;
  unreadNotificationCount: number;
}) {
  const notificationsLabel = formatNotificationsLabel(unreadNotificationCount);
  const hasUnreadNotifications = unreadNotificationCount > 0;

  const siteMenuLinks = [
    ...primarySiteLinks,
    { label: 'Create Event', href: '#create-event', Icon: CirclePlus },
    { label: 'Search', href: '#search', Icon: Search },
    { label: notificationsLabel, href: '#notifications', Icon: Bell },
  ];

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={hasUnreadNotifications ? `Site menu, ${notificationsLabel}` : 'Site menu'}
        className="relative -mr-3 -ml-2 flex size-11 items-center justify-center rounded-lg text-secondary transition-colors outline-none hover:bg-control focus-visible:ring-2 focus-visible:ring-primary data-[popup-open]:bg-control md:hidden"
      >
        <MenuIcon className="size-5" />
        {hasUnreadNotifications && (
          <span className="absolute top-2 right-2 size-2 rounded-full bg-event" />
        )}
      </Menu.Trigger>

      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={4} collisionPadding={16} className="z-50 md:hidden">
          <Menu.Popup className="flex max-h-(--available-height) w-60 flex-col gap-2 overflow-y-auto rounded-2xl bg-elevated p-2 text-sm font-medium shadow-xl ring-1 ring-subtle transition-opacity duration-150 outline-none data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
            {siteMenuLinks.map(({ label, href, Icon }) => (
              <Menu.LinkItem
                key={href}
                href={href}
                closeOnClick
                className="flex min-h-11 shrink-0 items-center gap-3 rounded-lg px-3 text-secondary outline-none data-[highlighted]:bg-control data-[highlighted]:text-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
              >
                <Icon className="size-4 text-icon-tertiary" />
                {label}
              </Menu.LinkItem>
            ))}

            <Menu.Separator className="mx-3 h-px shrink-0 bg-subtle" />

            {/* A disabled item keeps the clock reachable by keyboard and screen readers. */}
            <Menu.Item
              disabled
              className="flex min-h-11 shrink-0 items-center rounded-lg px-3 font-normal text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"
            >
              {clockDisplay}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
