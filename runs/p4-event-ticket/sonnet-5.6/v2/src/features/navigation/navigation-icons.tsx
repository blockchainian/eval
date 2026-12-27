import type { ComponentProps, ReactNode } from 'react';

type NavigationIconProps = Omit<ComponentProps<'svg'>, 'children'>;

export function SparkleLogo(props: NavigationIconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M9 0c.7 5.2 3.8 8.3 9 9-5.2.7-8.3 3.8-9 9-.7-5.2-3.8-8.3-9-9 5.2-.7 8.3-3.8 9-9Z" />
    </svg>
  );
}

export function EventTicketIcon(props: NavigationIconProps) {
  return (
    <OutlinedNavigationIcon {...props}>
      <path d="M2.75 1.75h10.5a2 2 0 0 1 2 2v1.5c-1.6 1.1-1.6 4.4 0 5.5v1.5a2 2 0 0 1-2 2H2.75a2 2 0 0 1-2-2v-1.5c1.6-1.1 1.6-4.4 0-5.5v-1.5a2 2 0 0 1 2-2Z" />
      <path d="M10.25 2v2.75M10.25 11.25V14" />
    </OutlinedNavigationIcon>
  );
}

export function CalendarDotsIcon(props: NavigationIconProps) {
  return (
    <OutlinedNavigationIcon {...props}>
      <rect x="1" y="2.25" width="14" height="13" rx="3" />
      <path d="M4.75.75v1.5M11.25.75v1.5" />
      <path d="M4.75 7.25h.01M8 7.25h.01M11.25 7.25h.01M4.75 10.75h.01M8 10.75h.01M11.25 10.75h.01" />
    </OutlinedNavigationIcon>
  );
}

export function CompassIcon(props: NavigationIconProps) {
  return (
    <OutlinedNavigationIcon {...props}>
      <circle cx="8" cy="8" r="7.25" />
      <path d="m10.9 5.1-1.2 4.1-4.6 1.7 1.2-4.1 4.6-1.7Z" />
    </OutlinedNavigationIcon>
  );
}

export function SearchIcon(props: NavigationIconProps) {
  return (
    <OutlinedNavigationIcon {...props}>
      <circle cx="7" cy="7" r="6" />
      <path d="m11.4 11.4 3.6 3.6" />
    </OutlinedNavigationIcon>
  );
}

export function NotificationBellIcon(props: NavigationIconProps) {
  return (
    <OutlinedNavigationIcon {...props}>
      <path d="M8 1C5.4 1 3.7 2.9 3.6 5.4 3.5 8.3 1.25 9.3 1.25 11.25c0 1 .8 1.5 1.75 1.5h10c.95 0 1.75-.5 1.75-1.5 0-1.95-2.25-2.95-2.35-5.85C12.3 2.9 10.6 1 8 1Z" />
      <path d="M5.5 13.25c.6 1.2 1.4 1.75 2.5 1.75s1.9-.55 2.5-1.75Z" fill="currentColor" />
    </OutlinedNavigationIcon>
  );
}

function OutlinedNavigationIcon({
  children,
  ...props
}: NavigationIconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}
