import type { ComponentProps } from 'react';

type NavigationIconProps = Pick<ComponentProps<'svg'>, 'className'>;

export function NavigationLogoIcon({ className }: NavigationIconProps) {
  return (
    <svg aria-hidden width="19" height="19" viewBox="0 0 19 19" fill="currentColor" className={className}>
      <path d="M9.5 0c.8 5.9 3.6 8.7 9.5 9.5-5.9.8-8.7 3.6-9.5 9.5-.8-5.9-3.6-8.7-9.5-9.5C5.9 8.7 8.7 5.9 9.5 0Z" />
    </svg>
  );
}

export function EventsIcon({ className }: NavigationIconProps) {
  return (
    <NavigationOutlineIcon className={className}>
      <path d="M2.75 1.75h10.5a2 2 0 0 1 2 2V5.5a2.5 2.5 0 0 0 0 5v1.75a2 2 0 0 1-2 2H2.75a2 2 0 0 1-2-2V10.5a2.5 2.5 0 0 0 0-5V3.75a2 2 0 0 1 2-2Z" />
      <path d="M10.25 2v2.5M10.25 11.5V14" />
    </NavigationOutlineIcon>
  );
}

export function CalendarsIcon({ className }: NavigationIconProps) {
  return (
    <NavigationOutlineIcon className={className}>
      <rect x="1.25" y="2.25" width="13.5" height="13" rx="3" />
      <path d="M4.75.75v2.5M11.25.75v2.5" />
      <path d="M4.75 7.25h.01M8 7.25h.01M11.25 7.25h.01M4.75 11.25h.01M8 11.25h.01M11.25 11.25h.01" />
    </NavigationOutlineIcon>
  );
}

export function DiscoverIcon({ className }: NavigationIconProps) {
  return (
    <NavigationOutlineIcon className={className}>
      <circle cx="8" cy="8" r="7.25" />
      <path d="m11 5-1.5 4.5L5 11l1.5-4.5Z" />
    </NavigationOutlineIcon>
  );
}

export function SearchIcon({ className }: NavigationIconProps) {
  return (
    <NavigationOutlineIcon className={className}>
      <circle cx="7.25" cy="7.25" r="6.25" />
      <path d="m11.75 11.75 3.5 3.5" />
    </NavigationOutlineIcon>
  );
}

export function NotificationsIcon({ className }: NavigationIconProps) {
  return (
    <NavigationOutlineIcon className={className}>
      <path d="M8 .75a4.75 4.75 0 0 0-4.75 4.75c0 2.5-.6 3.6-1.7 4.9-.8 1-.4 2.35 1.05 2.35h10.8c1.45 0 1.85-1.35 1.05-2.35-1.1-1.3-1.7-2.4-1.7-4.9A4.75 4.75 0 0 0 8 .75Z" />
      <path d="M5.25 13c.5 1.4 1.5 2.25 2.75 2.25S10.25 14.4 10.75 13" />
    </NavigationOutlineIcon>
  );
}

function NavigationOutlineIcon({ className, children }: ComponentProps<'svg'>) {
  return (
    <svg
      aria-hidden
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}
