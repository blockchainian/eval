import type { SVGProps } from 'react';

function StrokeIcon({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

export function SparkleLogoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="currentColor" {...props}>
      <path d="M8 0C8.7 5 11 7.3 16 8C11 8.7 8.7 11 8 16C7.3 11 5 8.7 0 8C5 7.3 7.3 5 8 0Z" />
    </svg>
  );
}

export function TicketStubIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <StrokeIcon strokeLinecap="butt" {...props}>
      <path d="M1 4.75A2.25 2.25 0 0 1 3.25 2.5h9.5A2.25 2.25 0 0 1 15 4.75v.9c0 .5-.3.8-.6 1.1a1.8 1.8 0 0 0 0 2.5c.3.3.6.6.6 1.1v.9a2.25 2.25 0 0 1-2.25 2.25h-9.5A2.25 2.25 0 0 1 1 11.25v-.9c0-.5.3-.8.6-1.1a1.8 1.8 0 0 0 0-2.5C1.3 6.45 1 6.15 1 5.65Z" />
      <path d="M10.4 2.5v3M10.4 10.5v3" />
    </StrokeIcon>
  );
}

export function NotificationBellIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <StrokeIcon {...props}>
      <path d="M8 1.25c-2.6 0-4.2 1.9-4.3 4.3-.1 1.9-.6 2.7-1.6 3.9-.9 1.1-.6 2.6.9 3 3.2.8 6.8.8 10 0 1.5-.4 1.8-1.9.9-3-1-1.2-1.5-2-1.6-3.9C12.2 3.15 10.6 1.25 8 1.25Z" />
      <path d="M5.6 13.2c1.6.2 3.2.2 4.8 0-.5 1.1-1.4 1.6-2.4 1.6s-1.9-.5-2.4-1.6Z" fill="currentColor" stroke="none" />
    </StrokeIcon>
  );
}

export function TicketQrIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <StrokeIcon {...props}>
      <path d="M1.5 6V4.5a3 3 0 0 1 3-3H6M10 1.5h1.5a3 3 0 0 1 3 3V6M14.5 10v1.5a3 3 0 0 1-3 3H10M6 14.5H4.5a3 3 0 0 1-3-3V10" />
      <path
        d="M4.5 4.5h2.9v2.9H4.5ZM8.7 4.5h2.9v2.9H8.7ZM4.5 8.7h2.9v2.9H4.5ZM8.7 8.7h2.9v2.9Z"
        fill="currentColor"
        stroke="none"
      />
    </StrokeIcon>
  );
}

export function InviteArrowIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <StrokeIcon {...props}>
      <path d="m9.6 2.3 5 4.9a.9.9 0 0 1 0 1.3l-5 4.8c-.5.5-1.3.2-1.3-.5v-2.3c-3.2 0-5.2 1-7 3.1 0-3.9 2.4-8.2 7-8.7V2.8c0-.7.8-1 1.3-.5Z" />
    </StrokeIcon>
  );
}

export function SubscribedPersonIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <StrokeIcon {...props}>
      <path d="M10.7 6.7A3.3 3.3 0 1 0 5.4 6.8c.7.7.6 1.5-.2 1.9C3 9.7 1.5 10.9 1.5 12.3c0 1.4 2.3 2.1 5.7 2.1" />
      <path d="m9.2 11.7 1.7 1.9 3.7-4.5" />
    </StrokeIcon>
  );
}

export function SubscribePersonIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <StrokeIcon {...props}>
      <path d="M10.7 6.7A3.3 3.3 0 1 0 5.4 6.8c.7.7.6 1.5-.2 1.9C3 9.7 1.5 10.9 1.5 12.3c0 1.4 2.3 2.1 5.7 2.1" />
      <path d="M11.9 9v5M9.4 11.5h5" />
    </StrokeIcon>
  );
}

export function XLogoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <StrokeIcon strokeWidth="1.1" strokeLinecap="butt" strokeLinejoin="miter" {...props}>
      <path d="M2.2 2h3.1l8.5 12h-3.1ZM2.2 14l4.9-5.3M8.9 6.8 13.3 2" />
    </StrokeIcon>
  );
}
