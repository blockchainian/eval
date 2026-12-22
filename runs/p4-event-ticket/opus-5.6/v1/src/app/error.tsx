'use client';

import { Button } from '@/components/ui/button';

export default function EventPageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">This event could not be loaded</h1>
      <p className="text-sm text-ink-muted">Please check your connection and try again.</p>
      <Button onClick={reset}>Try Again</Button>
    </main>
  );
}
