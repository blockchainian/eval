'use client';

import { CalendarDays, Compass, Menu, PanelsTopLeft } from 'lucide-react';
import { useRef } from 'react';

function NavigationLinks({
  discoverHref,
  onNavigate,
}: {
  discoverHref: string;
  onNavigate?: () => void;
}) {
  const links = [
    { label: 'Events', href: '/', icon: PanelsTopLeft, current: true },
    { label: 'Calendars', href: '#schedule', icon: CalendarDays },
    { label: 'Discover', href: discoverHref, icon: Compass },
  ];

  return links.map(({ label, href, icon: Icon, current }) => (
    <a key={label} href={href} aria-current={current ? 'page' : undefined} onClick={onNavigate}>
      <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
      {label}
    </a>
  ));
}

export function SiteNavigation({ discoverHref }: { discoverHref: string }) {
  const menu = useRef<HTMLDetailsElement>(null);

  function closeMenu() {
    if (menu.current) {
      menu.current.open = false;
    }
  }

  return (
    <>
      <nav className="desktop-nav" aria-label="Main navigation">
        <NavigationLinks discoverHref={discoverHref} />
      </nav>
      <details
        className="mobile-nav"
        ref={menu}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menu.current?.open) {
            closeMenu();
            menu.current.querySelector('summary')?.focus();
          }
        }}
      >
        <summary className="icon-control" aria-label="Main menu">
          <Menu size={21} aria-hidden="true" />
        </summary>
        <nav aria-label="Main navigation">
          <NavigationLinks discoverHref={discoverHref} onNavigate={closeMenu} />
        </nav>
      </details>
    </>
  );
}
