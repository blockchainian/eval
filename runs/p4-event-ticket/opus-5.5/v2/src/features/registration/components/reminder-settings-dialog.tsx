'use client';

import { Check, ChevronRight, X } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderChannel } from '@/features/registration/actions';
import type { ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

interface ReminderSettingsDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
  attendeeEmail: string;
}

export function ReminderSettingsDialog({
  title,
  summary,
  reminderChannel,
  attendeeEmail,
}: ReminderSettingsDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const options: { value: ReminderChannel; hint: string }[] = [
    { value: 'Email', hint: `Sent to ${attendeeEmail}` },
    { value: 'SMS', hint: 'Text message to your phone' },
    { value: 'None', hint: "Don't send me reminders" },
  ];
  const displayedSummary =
    optimisticChannel === reminderChannel
      ? summary
      : summary.replace(reminderChannel, optimisticChannel);

  function choose(channel: ReminderChannel) {
    setError(null);

    startTransition(async () => {
      setOptimisticChannel(channel);
      const result = await updateReminderChannel(channel);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="group flex min-h-14 w-full items-center gap-3 border-t border-hairline px-4 py-3 text-left transition-colors hover:bg-control/60 active:bg-control md:px-5">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{title}</span>
          <span className="block text-sm text-ink-secondary" aria-live="polite">
            {displayedSummary}
          </span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-ink-secondary transition-transform duration-150 group-hover:translate-x-0.5"
          aria-hidden
        />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <DialogTitle>Event Reminders</DialogTitle>
            <DialogDescription>Choose how we remind you before the event starts.</DialogDescription>
          </div>
          <DialogClose
            aria-label="Close dialog"
            className="-mt-1 -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-control hover:text-ink md:size-8"
          >
            <X className="size-4" aria-hidden />
          </DialogClose>
        </div>

        <fieldset className="mt-4 space-y-2" aria-busy={isPending}>
          <legend className="sr-only">Reminder channel</legend>
          {options.map(({ value, hint }) => {
            const checked = optimisticChannel === value;

            return (
              <label
                key={value}
                className={cn(
                  'flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ring-1 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-900/30',
                  checked
                    ? 'bg-control/70 ring-neutral-900/20'
                    : 'ring-hairline hover:bg-control/50',
                )}
              >
                <input
                  type="radio"
                  name="reminder-channel"
                  value={value}
                  checked={checked}
                  onChange={() => choose(value)}
                  className="sr-only"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink">{value}</span>
                  <span className="block truncate text-xs text-ink-secondary">{hint}</span>
                </span>
                <span
                  aria-hidden
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full transition-colors',
                    checked ? 'bg-neutral-900 text-white' : 'ring-1 ring-neutral-300',
                  )}
                >
                  {checked ? <Check className="size-3" /> : null}
                </span>
              </label>
            );
          })}
        </fieldset>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
