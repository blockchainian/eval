'use client';

import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderAction } from '@/features/registration/actions';
import type { ReminderChannel } from '@/types/event';

export interface ReminderDialogProps {
  title: string;
  summary: string;
  reminderChannel: ReminderChannel;
}

const CHANNEL_OPTIONS: Array<{ value: ReminderChannel; hint: string }> = [
  { value: 'Email', hint: 'Get a reminder in your inbox' },
  { value: 'SMS', hint: 'Get a text message before it starts' },
  { value: 'None', hint: 'No reminders for this event' },
];

/** Swaps the channel name at the end of the API summary while an update is in flight. */
function previewSummary(summary: string, from: ReminderChannel, to: ReminderChannel): string {
  const index = summary.lastIndexOf(from);
  if (from === to || index === -1) {
    return summary;
  }

  return `${summary.slice(0, index)}${to}${summary.slice(index + from.length)}`;
}

export function ReminderDialog({ title, summary, reminderChannel }: ReminderDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function selectChannel(next: ReminderChannel) {
    setError(null);
    startTransition(async () => {
      setOptimisticChannel(next);
      const result = await updateReminderAction(next);
      if (result.status === 'error') {
        setError(result.message);
      }
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="group flex w-full items-center gap-3 rounded-lg py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ink/25">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[15.5px] leading-6 font-semibold text-ink-tertiary transition-colors group-hover:text-ink-secondary">
            {title}
          </span>
          <span className="text-sm leading-6 text-ink-tertiary">
            {previewSummary(summary, reminderChannel, optimisticChannel)}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-tertiary" strokeWidth={2} />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="text-ink-secondary">
              Choose how you want to be reminded before the event starts.
            </DialogDescription>
          </div>

          <RadioGroup
            aria-label="Reminder channel"
            value={optimisticChannel}
            onValueChange={(value) => selectChannel(value as ReminderChannel)}
            className="flex flex-col gap-2"
          >
            {CHANNEL_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line-strong px-3 py-2 transition-colors has-[[data-checked]]:border-ink/40 has-[[data-checked]]:bg-card"
              >
                <Radio.Root
                  value={option.value}
                  className="flex size-5 shrink-0 items-center justify-center rounded-full border border-ink/30 outline-none focus-visible:ring-2 focus-visible:ring-ink/25 data-[checked]:border-ink data-[checked]:bg-ink"
                >
                  <Radio.Indicator className="size-2 rounded-full bg-white" />
                </Radio.Root>
                <span className="flex flex-col">
                  <span className="text-[15px] font-medium text-ink">{option.value}</span>
                  <span className="text-[13px] text-ink-secondary">{option.hint}</span>
                </span>
              </label>
            ))}
          </RadioGroup>

          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-3">
            {isPending ? (
              <span role="status" className="text-sm text-ink-secondary">
                Saving…
              </span>
            ) : null}
            <DialogClose render={<Button />}>Done</DialogClose>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
