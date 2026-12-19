'use client';

import { Button } from '@/components/ui/button';

interface ErrorPageProps {
  reset: () => void;
}

export default function ErrorPage({ reset }: ErrorPageProps) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-3 px-6">
      <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
        We couldn&apos;t load this event
      </h1>
      <p className="text-[15px] text-[var(--text-secondary)]">
        The event service did not respond. Check your connection and try again.
      </p>
      <Button size="lg" onClick={reset}>
        Try Again
      </Button>
    </main>
  );
}
