import Link from 'next/link';
import { HeaderActions } from '@/features/navigation/header-actions';
import { SiteNavigation } from '@/features/navigation/site-navigation';
import type { ViewerProfile } from '@/types/event';

export function SiteHeader({
  viewer,
  eventTitle,
  discoverHref,
}: {
  viewer: ViewerProfile;
  eventTitle: string;
  discoverHref: string;
}) {
  const { clockDisplay, avatarUrl, name, email, unreadNotifications } = viewer;

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="icon-control brand-mark" aria-label="Home">
          <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">
            <path
              fill="currentColor"
              d="M14 0c1.8 8.6 5.4 12.2 14 14-8.6 1.8-12.2 5.4-14 14C12.2 19.4 8.6 15.8 0 14 8.6 12.2 12.2 8.6 14 0Z"
            />
          </svg>
        </Link>
        <SiteNavigation discoverHref={discoverHref} />
        <div className="header-actions">
          <span className="viewer-clock tabular-nums">{clockDisplay}</span>
          <HeaderActions
            avatarUrl={avatarUrl}
            name={name}
            email={email}
            unreadNotifications={unreadNotifications}
            eventTitle={eventTitle}
          />
        </div>
      </div>
    </header>
  );
}
