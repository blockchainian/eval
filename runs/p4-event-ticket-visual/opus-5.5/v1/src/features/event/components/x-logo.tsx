interface XLogoProps {
  className?: string;
}

export function XLogo({ className }: XLogoProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round">
      <path d="M4 4l11.733 16H20L8.267 4H4z" />
      <path d="M4 20l6.768-6.768M13.232 10.768L20 4" strokeLinecap="round" />
    </svg>
  );
}
