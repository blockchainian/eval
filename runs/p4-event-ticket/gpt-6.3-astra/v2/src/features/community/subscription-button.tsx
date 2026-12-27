'use client';

import { UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { updateSubscription } from '@/lib/api/event-actions';

export function SubscriptionButton({ isSubscribed }: { isSubscribed: boolean }) {
  const [isFollowing, setFollowing] = useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();
  const [subscriptionError, setSubscriptionError] = useState<string>();
  const SubscriptionIcon = isFollowing ? UserCheck : UserPlus;

  function toggleSubscription() {
    setSubscriptionError(undefined);
    startTransition(async () => {
      setFollowing(!isFollowing);
      const result = await updateSubscription(!isFollowing);
      setSubscriptionError(result.error);
    });
  }

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        className="size-11 rounded-full bg-black/[0.04] text-black/60 md:size-[30px]"
        aria-label="Subscribe"
        aria-pressed={isFollowing}
        disabled={isPending}
        onClick={toggleSubscription}
      >
        <SubscriptionIcon size={16} />
      </Button>
      {subscriptionError && (
        <p role="alert" className="absolute right-0 z-10 mt-1 w-52 rounded-lg bg-white p-2 text-red-800 shadow">
          {subscriptionError}
        </p>
      )}
    </div>
  );
}
