'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminder } from '@/features/registration/actions/update-reminder';
import type { ActionResult } from '@/types/action-result';
import type { ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [updateResult, setUpdateResult] = useState<ActionResult | null>(null);
  const [, startTransition] = useTransition();

  const optimisticSummary = summary.replace(
    `Reminder: ${reminderChannel}`,
    `Reminder: ${optimisticChannel}`,
  );

  function selectChannel(nextChannel: ReminderChannel) {
    setUpdateResult(null);

    startTransition(async () => {
      setOptimisticChannel(nextChannel);

      try {
        setUpdateResult(await updateReminder(nextChannel));
      } catch {
        setUpdateResult({
          status: 'error',
          message: 'Could not update your reminder. Please try again.',
        });
      }
    });
  }

  return (
    <Dialog onOpenChange={() => setUpdateResult(null)}>
      <DialogTrigger className="group -mx-0.5 mt-4 flex w-[calc(100%+4px)] max-md:mt-6 cursor-pointer items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4 pb-[17px] text-left text-[var(--text-tertiary)]">
        <span className="min-w-0">
          <span className="block leading-6 font-semibold">{title}</span>
          <span className="mt-0.5 block text-sm leading-[21px]">{optimisticSummary}</span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 group-hover:text-[var(--text-primary)]"
        />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded.
        </DialogDescription>

        <fieldset className="mt-4 flex flex-col gap-2">
          <legend className="sr-only">Reminder channel</legend>
          {REMINDER_CHANNELS.map((channel) => (
            <label
              key={channel}
              className="flex h-11 cursor-pointer items-center gap-3 rounded-lg bg-[var(--surface-control)] px-3 text-sm font-medium has-checked:ring-2 has-checked:ring-neutral-900"
            >
              <input
                type="radio"
                name="reminder-channel"
                value={channel}
                checked={optimisticChannel === channel}
                onChange={() => selectChannel(channel)}
                className="size-4 accent-neutral-900"
              />
              {channel}
            </label>
          ))}
        </fieldset>

        {updateResult && (
          <p
            role={updateResult.status === 'error' ? 'alert' : 'status'}
            className={cn(
              'mt-3 text-sm',
              updateResult.status === 'error' ? 'text-red-700' : 'text-green-800',
            )}
          >
            {updateResult.message}
          </p>
        )}

        <DialogClose
          className={cn(buttonVariants({ variant: 'secondary', size: 'lg' }), 'mt-4 w-full')}
        >
          Close
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
