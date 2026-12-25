'use client';

import { UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { setCommunitySubscription } from '@/features/community/community-actions';

interface SubscribeToggleProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeToggle({ communityName, isSubscribed }: SubscribeToggleProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();
  const SubscriptionIcon = optimisticSubscribed ? UserRoundCheck : UserRoundPlus;

  function toggleSubscription() {
    startTransition(async () => {
      setOptimisticSubscribed(!optimisticSubscribed);
      await setCommunitySubscription(!optimisticSubscribed);
    });
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-pressed={optimisticSubscribed}
      aria-label={`Subscribe to ${communityName}`}
      disabled={isPending}
      onClick={toggleSubscription}
      className="size-11 rounded-full bg-control text-soft disabled:opacity-100 md:size-[30px]"
    >
      <SubscriptionIcon aria-hidden className="size-4" />
    </Button>
  );
}
