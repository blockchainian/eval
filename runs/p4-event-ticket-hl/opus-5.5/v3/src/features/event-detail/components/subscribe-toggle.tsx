'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { ActionFeedback } from '@/components/action-feedback';
import { Button } from '@/components/ui/button';
import { toggleSubscription } from '@/features/event-detail/event-actions';
import { IDLE_RESULT, type ActionResult } from '@/lib/actions/action-result';

export function SubscribeToggle({ communityName, isSubscribed }: { communityName: string; isSubscribed: boolean }) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [result, setResult] = useState<ActionResult>(IDLE_RESULT);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    const next = !optimisticSubscribed;
    startTransition(async () => {
      setOptimisticSubscribed(next);
      const response = await toggleSubscription(next);
      setResult(response.status === 'error' ? response : IDLE_RESULT);
    });
  }

  const Icon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        size="icon"
        aria-pressed={optimisticSubscribed}
        aria-busy={isPending}
        aria-label={`Subscribe to ${communityName}`}
        title={optimisticSubscribed ? 'Subscribed' : 'Subscribe'}
        onClick={handleClick}
        className="tap-target size-[30px] rounded-full bg-[#ebe7e8] text-ink-secondary hover:bg-[#e2dfe0] aria-pressed:text-ink"
      >
        <Icon className="size-4" aria-hidden />
      </Button>
      <ActionFeedback result={result} className="text-xs" />
    </div>
  );
}
