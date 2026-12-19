'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setSubscriptionAction } from '@/features/event/actions';

export interface SubscribeToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeToggle({ communityName, isSubscribed }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();

  const Icon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;
  const label = optimisticSubscribed
    ? `Subscribed to ${communityName}`
    : `Subscribe to ${communityName}`;

  return (
    <Button
      variant="secondary"
      size="icon"
      aria-pressed={optimisticSubscribed}
      aria-label={label}
      title={label}
      aria-busy={isPending}
      onClick={() => {
        const next = !optimisticSubscribed;
        startTransition(async () => {
          setOptimisticSubscribed(next);
          await setSubscriptionAction(next);
        });
      }}
      className="rounded-full text-ink-secondary aria-pressed:text-ink"
    >
      <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
    </Button>
  );
}
