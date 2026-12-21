'use client';

import { Check, ChevronRight } from 'lucide-react';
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

interface ReminderDialogProps {
  title: string;
  initialChannel: ReminderChannel;
  initialSummary: string;
}

const REMINDER_OPTIONS: Array<{
  value: ReminderChannel;
  label: string;
  description: string;
}> = [
  {
    value: 'Email',
    label: 'Email',
    description: 'Receive event reminders by email before start time.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Receive a text message reminder shortly before the event.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Turn off automatic reminders for this event.',
  },
];

export function ReminderDialog({
  title,
  initialChannel,
  initialSummary,
}: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] =
    useState<ReminderChannel>(initialChannel);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic({
    channel: initialChannel,
    summary: initialSummary,
  });

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(optimisticReadiness.channel);
      setError(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextChannel = selectedChannel;
    startTransition(async () => {
      setOptimisticReadiness({
        channel: nextChannel,
        summary: `Profile Complete · Reminder: ${nextChannel}`,
      });
      const result = await updateReminderAction(nextChannel);
      if (!result.ok) {
        setError(result.error ?? 'Could not save reminder preference.');
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="flex min-h-[60px] w-full items-center justify-between gap-3 bg-[var(--surface-card-footer)] px-4 py-3.5 text-left transition-colors hover:bg-[#ebecef] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 sm:px-5"
          />
        }
      >
        <div className="min-w-0">
          <p className="text-[14px] leading-snug font-semibold text-[#3f444a]">
            {title}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-[var(--text-secondary)]">
            {optimisticReadiness.summary}
          </p>
        </div>

        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)]">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before this event starts.
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-[var(--text-secondary)]">
              Reminder channel
            </legend>

            {REMINDER_OPTIONS.map((option) => {
              const checked = selectedChannel === option.value;
              return (
                <label
                  key={option.value}
                  htmlFor={`reminder-${option.value.toLowerCase()}`}
                  className={
                    checked
                      ? 'flex min-h-11 cursor-pointer items-start justify-between gap-3 rounded-xl border border-neutral-900 bg-neutral-50 px-3.5 py-2.5'
                      : 'flex min-h-11 cursor-pointer items-start justify-between gap-3 rounded-xl border border-black/10 bg-white px-3.5 py-2.5 hover:bg-neutral-50'
                  }
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      id={`reminder-${option.value.toLowerCase()}`}
                      type="radio"
                      name="reminderChannel"
                      value={option.value}
                      checked={checked}
                      onChange={() => setSelectedChannel(option.value)}
                      className="mt-1 size-4 accent-neutral-900"
                    />
                    <div>
                      <span className="block text-sm font-medium text-[var(--text-primary)]">
                        {option.label}
                      </span>
                      <span className="block text-xs text-[var(--text-secondary)]">
                        {option.description}
                      </span>
                    </div>
                  </div>
                  {checked ? (
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-neutral-900"
                      aria-hidden="true"
                    />
                  ) : null}
                </label>
              );
            })}
          </fieldset>

          {error ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11 md:min-h-0"
                />
              }
            >
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:min-h-0"
            >
              {isPending ? 'Saving...' : 'Save Preference'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
