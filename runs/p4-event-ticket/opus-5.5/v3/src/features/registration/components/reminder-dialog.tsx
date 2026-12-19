'use client';

import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { ChevronRight, LoaderCircle } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition } from 'react';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogCloseIconButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderChannel } from '@/features/registration/actions';
import { REMINDER_CHANNELS } from '@/features/registration/reminder-channels';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

type ReminderDialogProps = {
  readiness: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;
};

export function ReminderDialog({ readiness }: ReminderDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(readiness.reminderChannel);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const labelId = useId();

  function handleValueChange(value: unknown) {
    const channel = value as ReminderChannel;
    startTransition(async () => {
      setOptimisticChannel(channel);
      const result = await updateReminderChannel(channel);
      setError(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <Dialog>
      <DialogTrigger
        aria-busy={isPending || undefined}
        className="flex w-full items-center gap-3 rounded-b-2xl px-4 py-3 text-left transition-colors hover:bg-control/60 active:bg-control max-md:min-h-11"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold text-ink">{readiness.title}</span>
          <span className="truncate text-sm text-ink-secondary">{readiness.summary}</span>
        </span>
        {isPending ? (
          <LoaderCircle aria-hidden className="size-4 animate-spin text-ink-secondary" />
        ) : (
          <ChevronRight aria-hidden className="size-4 text-ink-secondary" />
        )}
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <DialogTitle>Event Reminders</DialogTitle>
            <DialogDescription>Choose how we remind you before the event starts.</DialogDescription>
          </div>
          <DialogCloseIconButton className="-mt-1 -mr-1" />
        </div>
        <p id={labelId} className="sr-only">
          Reminder channel
        </p>
        <RadioGroup
          aria-labelledby={labelId}
          value={optimisticChannel}
          onValueChange={handleValueChange}
          className="mt-4 flex flex-col gap-2"
        >
          {REMINDER_CHANNELS.map((channel) => (
            <label
              key={channel}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-hairline bg-card px-3 text-sm font-medium text-ink transition-colors hover:bg-control/60 has-[[data-checked]]:border-neutral-400 has-[[data-checked]]:bg-elevated"
            >
              <Radio.Root
                value={channel}
                className="flex size-4 items-center justify-center rounded-full border border-neutral-400 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 data-[checked]:border-ink data-[checked]:bg-ink"
              >
                <Radio.Indicator className="size-1.5 rounded-full bg-white" />
              </Radio.Root>
              {channel}
            </label>
          ))}
        </RadioGroup>
        <p role={error ? 'alert' : 'status'} className={cn('mt-3 min-h-5 text-sm', error ? 'text-red-700' : 'text-ink-secondary')}>
          {error ?? (isPending ? 'Saving…' : null)}
        </p>
        <div className="mt-2 flex justify-end">
          <DialogClose className={cn(buttonVariants(), 'max-md:h-11')}>Done</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
