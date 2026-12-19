'use client';

import { Button } from '@/components/ui/button';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold text-ink">We couldn&apos;t load this event</h1>
      <p className="text-sm text-ink-secondary">Please check your connection and try again.</p>
      <Button onClick={reset}>Try Again</Button>
    </main>
  );
}
