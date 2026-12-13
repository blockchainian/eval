'use client';

import { Button } from '@/components/ui/button';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="error-page">
      <h1>Couldn’t load the event</h1>
      <p>The event details are temporarily unavailable.</p>
      <Button onClick={reset}>Try Again</Button>
    </main>
  );
}
