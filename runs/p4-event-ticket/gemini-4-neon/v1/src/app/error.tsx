'use client';

import { Button } from '@/components/ui/button';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f3f5f7] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-[rgba(19,21,23,0.08)] bg-white p-6 text-center shadow-xs">
        <h1 className="text-lg font-semibold tracking-tight text-[#131517]">
          Unable to load event details
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6168]">
          {error.message || 'The event service is temporarily unavailable. Please try again.'}
        </p>
        <div className="mt-5 flex justify-center">
          <Button type="button" onClick={reset}>
            Try Again
          </Button>
        </div>
      </div>
    </div>
  );
}
