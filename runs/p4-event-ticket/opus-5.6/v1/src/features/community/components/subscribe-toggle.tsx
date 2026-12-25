'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { updateSubscription } from '@/features/community/actions/update-subscription';

interface SubscribeToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeToggle({ communityName, isSubscribed }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function toggleSubscription() {
    const nextSubscribed = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextSubscribed);

      try {
        const result = await updateSubscription(nextSubscribed);

        if (result.status === 'error') {
          setErrorMessage(result.message);
        }
      } catch {
        setErrorMessage('Could not update your subscription. Please try again.');
      }
    });
  }

  const StatusIcon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={optimisticSubscribed}
        onClick={toggleSubscription}
        className="flex size-[30px] cursor-pointer items-center justify-center rounded-full bg-[#e9eaec] text-[var(--text-secondary)] transition-colors hover:bg-[#dfe1e4] motion-reduce:transition-none max-md:size-11"
      >
        <StatusIcon aria-hidden="true" className="size-4" />
      </button>

      {errorMessage && (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-56 rounded-lg bg-white p-2 text-xs text-red-700 shadow-md"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
