'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { setReminderChannel } from '@/features/event/actions/event-actions';
import type { ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

const CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

function replaceChannel(summary: string, from: ReminderChannel, to: ReminderChannel): string {
  return summary.endsWith(from) ? `${summary.slice(0, -from.length)}${to}` : summary;
}

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const displayedSummary = replaceChannel(summary, reminderChannel, optimisticChannel);

  function selectChannel(channel: ReminderChannel) {
    setError('');

    startTransition(async () => {
      setOptimisticChannel(channel);
      const result = await setReminderChannel(channel);
      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="-mx-[18px] flex w-[calc(100%+36px)] items-center gap-3 rounded-b-xl px-[18px] py-4 text-left transition-colors hover:bg-black/[0.02]">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium text-ink-tertiary">{title}</span>
          <span className="mt-0.5 block text-[15px] text-ink-tertiary" aria-live="polite">
            {displayedSummary}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4 text-ink-tertiary" />
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how we remind you before the event starts.
        </DialogDescription>

        <fieldset className="mt-4" disabled={isPending}>
          <legend className="text-sm font-medium text-ink">Reminder channel</legend>
          <div className="mt-2 flex flex-col gap-2">
            {CHANNELS.map((channel) => (
              <label
                key={channel}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm font-medium text-ink transition-colors',
                  optimisticChannel === channel
                    ? 'border-neutral-900 bg-neutral-50'
                    : 'border-neutral-200 hover:bg-neutral-50',
                )}
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={channel}
                  checked={optimisticChannel === channel}
                  onChange={() => selectChannel(channel)}
                  className="size-4 accent-neutral-900"
                />
                {channel}
              </label>
            ))}
          </div>
        </fieldset>

        <p role={error ? 'alert' : 'status'} className={cn('mt-3 min-h-5 text-sm', error ? 'text-red-700' : 'text-ink-secondary')}>
          {error || (isPending ? 'Saving…' : `Reminder: ${optimisticChannel}`)}
        </p>

        <div className="mt-2 flex justify-end">
          <DialogClose className="inline-flex h-11 items-center rounded-lg bg-neutral-900 px-4 text-sm font-medium text-white hover:bg-neutral-800 md:h-9">
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
