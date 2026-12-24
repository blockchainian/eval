'use client';

import { Button } from '@/components/ui/button';

export default function EventPageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold">This event could not be loaded</h1>
      <Button size="lg" onClick={reset}>
        Try Again
      </Button>
    </main>
  );
}
