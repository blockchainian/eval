'use client';

import { Button } from '@/components/ui/button';

export default function EventPageError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="text-sm text-secondary">We couldn&apos;t load this event. Please try again.</p>
      <Button onClick={reset}>Try Again</Button>
    </main>
  );
}
