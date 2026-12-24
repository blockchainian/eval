export function TicketQrIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      className={className}
    >
      <path d="M6.2 1.5H4.5a3 3 0 0 0-3 3v1.7M9.8 1.5h1.7a3 3 0 0 1 3 3v1.7M6.2 14.5H4.5a3 3 0 0 1-3-3V9.8M9.8 14.5h1.7a3 3 0 0 0 3-3V9.8" />
      <path d="M5.7 5.7h.01M10.3 5.7h.01M5.7 10.3h.01M10.3 10.3h.01" strokeWidth="2.7" />
    </svg>
  );
}
