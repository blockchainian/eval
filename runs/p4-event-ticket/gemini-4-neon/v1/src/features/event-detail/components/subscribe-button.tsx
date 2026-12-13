'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { Check, Plus } from 'lucide-react';
import { toggleSubscriptionAction } from '@/features/event-detail/actions';

interface SubscribeButtonProps {
  communityName: string;
  initialSubscribed: boolean;
}

export function SubscribeButton({
  communityName,
  initialSubscribed,
}: SubscribeButtonProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(
    initialSubscribed,
    (_currentState: boolean, nextState: boolean) => nextState,
  );

  function handleToggleSubscription(): void {
    const nextValue = !optimisticSubscribed;
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticSubscribed(nextValue);

      const result = await toggleSubscriptionAction(nextValue);
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

  const label = optimisticSubscribed
    ? `Subscribed to ${communityName}`
    : `Subscribe to ${communityName}`;

  return (
    <div className="flex shrink-0 flex-col items-end">
      <button
        type="button"
        onClick={handleToggleSubscription}
        disabled={isPending}
        aria-pressed={optimisticSubscribed}
        aria-label={label}
        title={label}
        className={
          optimisticSubscribed
            ? 'inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-[rgba(19,21,23,0.1)] bg-[#eeedf1] text-[#131517] transition-colors hover:bg-[#e3e2e8] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none disabled:opacity-60 md:size-8'
            : 'inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-[#131517] text-white transition-colors hover:bg-[#2a2e33] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none disabled:opacity-60 md:size-8'
        }
      >
        {optimisticSubscribed ? (
          <Check className="size-4 md:size-3.5" strokeWidth={2.2} />
        ) : (
          <Plus className="size-4 md:size-3.5" strokeWidth={2.2} />
        )}
      </button>

      {errorMessage ? (
        <p role="alert" className="mt-1 text-[11px] text-[#d92d20]">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
