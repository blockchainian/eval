'use client';

import { Check, ChevronRight, UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { setReminder, setSubscription } from './actions';

export function SubscriptionButton({ isSubscribed }: { isSubscribed: boolean }) {
  const [isOptimisticallySubscribed, updateSubscription] = useOptimistic(isSubscribed);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const Icon = isOptimisticallySubscribed ? UserCheck : UserPlus;

  function toggleSubscription() {
    startTransition(async () => {
      updateSubscription(!isOptimisticallySubscribed);
      const result = await setSubscription(!isOptimisticallySubscribed);
      setError(result.error);
    });
  }

  return (
    <div>
      <button
        aria-label="Subscribe"
        aria-pressed={isOptimisticallySubscribed}
        disabled={isPending}
        onClick={toggleSubscription}
        className="grid size-11 place-items-center rounded-full bg-black/[.035] text-secondary hover:bg-black/10 md:size-[30px]"
      >
        <Icon size={16} />
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({ readiness }: { readiness: RegistrationReadiness }) {
  const [isOpen, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const [selectedChannel, selectChannel] = useOptimistic(readiness.reminderChannel);

  function changeReminder(channel: ReminderChannel) {
    startTransition(async () => {
      selectChannel(channel);
      const result = await setReminder(channel);
      setError(result.error);
      if (!result.error) {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <div className="mx-4 border-t border-subtle">
        <DialogTrigger className="flex w-full items-center justify-between py-[17px] text-left text-muted hover:text-black">
          <span>
            <span className="block font-bold">{readiness.title}</span>
            <span className="mt-0.5 block text-sm">{readiness.summary}</span>
          </span>
          <ChevronRight size={15} />
        </DialogTrigger>
      </div>

      <DialogContent>
        <DialogTitle>Reminder</DialogTitle>
        <div className="mt-4 grid gap-2">
          {channels.map((channel) => (
            <button
              key={channel}
              aria-pressed={channel === selectedChannel}
              disabled={isPending}
              className="flex h-11 items-center justify-between rounded-xl bg-neutral-100 px-4 aria-pressed:bg-neutral-900 aria-pressed:text-white"
              onClick={() => changeReminder(channel)}
            >
              {channel}
              {channel === selectedChannel && <Check size={18} />}
            </button>
          ))}
          {error && <p role="alert">{error}</p>}
          <DialogClose className="h-11">Close</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
