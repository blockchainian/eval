import Image from 'next/image';
import Link from 'next/link';
import { Bell, Search } from 'lucide-react';
import { MobileMenu } from '@/features/event/mobile-menu';
import { SiteNavigation } from '@/features/event/site-navigation';
import type { ViewerProfile } from '@/types/event';

export function SiteHeader({ viewer }: { viewer: ViewerProfile }) {
  return (
    <header className="site-header">
      <Link className="site-mark icon-link" href="/" aria-label="Home">✦</Link>
      <nav className="desktop-navigation" aria-label="Main navigation"><SiteNavigation /></nav>
      <div className="header-tools">
        <span className="header-clock">{viewer.clockDisplay}</span>
        <a className="create-event" href="https://luma.com/create">Create Event</a>
        <a className="header-icon icon-link" href="https://luma.com/discover" aria-label="Search events"><Search size={17} /></a>
        <a className="header-icon icon-link" href="https://luma.com/notifications" aria-label={`Notifications, ${viewer.unreadNotifications} unread`}><Bell size={17} /></a>
        <Image className="avatar viewer-avatar" src={viewer.avatarUrl} alt={viewer.name} width={24} height={24} />
      </div>
      <MobileMenu />
    </header>
  );
}
