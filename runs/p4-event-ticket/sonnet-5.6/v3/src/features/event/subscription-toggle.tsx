'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { updateCommunitySubscription } from '@/features/event/event-actions';

interface SubscriptionToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscriptionToggle({ communityName, isSubscribed }: SubscriptionToggleProps) {
  const [optimisticIsSubscribed, setOptimisticIsSubscribed] = useOptimistic(isSubscribed);
  const [isSaving, startSaving] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function toggleSubscription() {
    const nextIsSubscribed = !optimisticIsSubscribed;

    startSaving(async () => {
      setErrorMessage(null);
      setOptimisticIsSubscribed(nextIsSubscribed);

      const result = await updateCommunitySubscription(nextIsSubscribed);
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  const SubscriptionIcon = optimisticIsSubscribed ? UserRoundCheck : UserRoundPlus;

  return (
    <>
      <button
        type="button"
        aria-label={`Subscribe to ${communityName}`}
        aria-pressed={optimisticIsSubscribed}
        aria-busy={isSaving}
        disabled={isSaving}
        onClick={toggleSubscription}
        className="inline-flex size-[30px] shrink-0 items-center justify-center rounded-full bg-(--surface-control) text-(--text-tertiary) hover:text-(--text-primary) max-md:size-11"
      >
        <SubscriptionIcon aria-hidden="true" className="size-4" />
      </button>
      {errorMessage && (
        <p role="alert" className="text-xs text-red-700">
          {errorMessage}
        </p>
      )}
    </>
  );
}
