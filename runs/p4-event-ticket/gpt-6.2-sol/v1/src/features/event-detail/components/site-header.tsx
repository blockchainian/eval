import Image from 'next/image';
import Link from 'next/link';
import { CreateEvent, MobileNavigation, Notifications, SearchEvents } from '@/features/event-detail/components/header-tools';
import { navigation } from '@/features/event-detail/components/navigation';
import type { ViewerProfile } from '@/types/event';

export function BrandMark() {
  return (
    <Link className="brand-mark" href="/" aria-label="Home">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d="M12 0c.85 7.32 4.68 11.15 12 12-7.32.85-11.15 4.68-12 12C11.15 16.68 7.32 12.85 0 12 7.32 11.15 11.15 7.32 12 0Z" /></svg>
    </Link>
  );
}

export function SiteHeader({ viewer, title, discoverHref }: { viewer: ViewerProfile; title: string; discoverHref: string }) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <BrandMark />
        <nav className="desktop-navigation" aria-label="Main navigation">
          {navigation.map(({ label, href, icon: Icon }) => (
            <a key={label} href={label === 'Discover' ? discoverHref : href} aria-current={label === 'Events' ? 'page' : undefined}><Icon size={16} /> {label}</a>
          ))}
        </nav>
        <div className="header-tools">
          <span className="viewer-clock desktop-only">{viewer.clockDisplay}</span>
          <div className="desktop-only"><CreateEvent /></div>
          <MobileNavigation clock={viewer.clockDisplay} discoverHref={discoverHref} />
          <SearchEvents title={title} />
          <Notifications count={viewer.unreadNotifications} />
          <Image className="avatar viewer-avatar" src={viewer.avatarUrl} width={32} height={32} alt={viewer.name} />
        </div>
      </div>
    </header>
  );
}
