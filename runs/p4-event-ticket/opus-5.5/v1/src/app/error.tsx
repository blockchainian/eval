'use client';

import { RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function EventError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight text-ink">We couldn&apos;t load this event</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        The event service is temporarily unreachable. Check that it&apos;s running, then try again.
      </p>
      <Button onClick={() => retry()} className="mt-6">
        <RotateCcw aria-hidden className="size-4" />
        Try Again
      </Button>
    </main>
  );
}
