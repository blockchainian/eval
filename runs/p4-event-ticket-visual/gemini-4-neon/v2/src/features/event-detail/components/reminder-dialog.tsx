'use client';

import { Check, ChevronRight, X } from 'lucide-react';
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
import { updateReminderAction } from '@/features/event-detail/actions';
import type { ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

interface ReminderDialogProps {
  title: string;
  initialChannel: ReminderChannel;
  initialSummary: string;
}

const CHANNELS: Array<{ value: ReminderChannel; description: string }> = [
  { value: 'Email', description: 'Receive event reminders via email.' },
  { value: 'SMS', description: 'Receive event reminders by text message.' },
  { value: 'None', description: 'Turn off automatic event reminders.' },
];

export function ReminderDialog({
  title,
  initialChannel,
  initialSummary,
}: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticState, setOptimisticState] = useOptimistic(
    { channel: initialChannel, summary: initialSummary },
    (_current, nextChannel: ReminderChannel) => ({
      channel: nextChannel,
      summary: `Profile Complete · Reminder: ${nextChannel}`,
    }),
  );

  function handleSelectChannel(channel: ReminderChannel) {
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticState(channel);
      const result = await updateReminderAction(channel);
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Failed to update reminder preference.');
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="flex min-h-11 w-full cursor-pointer items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-black/[0.02] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none sm:px-5"
          />
        }
      >
        <div className="min-w-0 pr-3">
          <p className="text-[14.5px] font-semibold text-[var(--text-secondary)]">
            {title}
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-tertiary)]">
            {optimisticState.summary}
          </p>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-tertiary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="mt-1">
              Choose how you want to be reminded before the event starts.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close reminder dialog"
                className="size-11 rounded-lg md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div role="radiogroup" aria-label="Reminder channel" className="mt-4 flex flex-col gap-2">
          {CHANNELS.map((option) => {
            const selected = optimisticState.channel === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={isPending}
                onClick={() => handleSelectChannel(option.value)}
                className={cn(
                  'flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none disabled:opacity-60',
                  selected
                    ? 'border-neutral-900 bg-neutral-900/[0.04]'
                    : 'border-black/10 bg-white hover:bg-neutral-50',
                )}
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {option.value}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {option.description}
                  </p>
                </div>
                {selected ? (
                  <Check className="size-4 shrink-0 text-neutral-900" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {errorMessage}
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
