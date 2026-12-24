export function XLogoIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      className={className}
    >
      <path d="M1.4 1.3h3.5l9.7 13.4h-3.5L1.4 1.3Z" strokeLinejoin="round" />
      <path d="M14 1.3 8.9 7.1M7.1 9.1 2 14.7" strokeLinecap="round" />
    </svg>
  );
}
