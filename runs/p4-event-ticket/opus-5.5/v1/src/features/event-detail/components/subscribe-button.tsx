'use client';

import { BellPlus, Check } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { setCommunitySubscription } from '@/features/event-detail/actions';
import { cn } from '@/utils/cn';

interface SubscribeButtonProps {
  communityName: string;
  isSubscribed: boolean;
}

export function SubscribeButton({ communityName, isSubscribed }: SubscribeButtonProps) {
  const [optimisticSubscribed, setOptimisticSubscribed] = useOptimistic(isSubscribed);
  const [failed, setFailed] = useState(false);
  const [, startTransition] = useTransition();
  const label = optimisticSubscribed ? 'Subscribed' : 'Subscribe';

  function toggle() {
    const next = !optimisticSubscribed;
    setFailed(false);

    startTransition(async () => {
      setOptimisticSubscribed(next);
      const result = await setCommunitySubscription(next);
      if (!result.ok) {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          aria-pressed={optimisticSubscribed}
          aria-label={`Subscribe to ${communityName}`}
          onClick={toggle}
          className={cn(
            'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ink/30 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas md:size-9',
            optimisticSubscribed
              ? 'bg-control text-ink hover:bg-control-hover active:bg-control-active'
              : 'bg-ink text-white hover:bg-ink/85 active:bg-ink/75',
          )}
        >
          {optimisticSubscribed ? (
            <Check aria-hidden className="size-4" strokeWidth={2.5} />
          ) : (
            <BellPlus aria-hidden className="size-4" />
          )}
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <span role="status" className="sr-only">
        {failed ? 'Subscription could not be updated. Try again.' : ''}
      </span>
    </>
  );
}
