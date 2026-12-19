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
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

interface ReminderDialogProps {
  readiness: RegistrationReadiness;
}

const REMINDER_OPTIONS: Array<{
  value: ReminderChannel;
  label: string;
  description: string;
}> = [
  {
    value: 'Email',
    label: 'Email',
    description: 'Receive event reminders in your inbox before doors open.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Get a text message reminder shortly before the event starts.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Turn off automatic reminders for this event.',
  },
];

export function ReminderDialog({ readiness }: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    readiness.reminderChannel,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic(
    readiness,
    (current: RegistrationReadiness, nextChannel: ReminderChannel) => ({
      ...current,
      reminderChannel: nextChannel,
      summary: `Profile Complete · Reminder: ${nextChannel}`,
    }),
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(readiness.reminderChannel);
      setError(null);
    }
  }

  function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      setOptimisticReadiness(selectedChannel);
      const result = await updateReminderAction({
        reminderChannel: selectedChannel,
      });

      if (!result.ok) {
        setError(result.error);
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
            className="flex min-h-14 w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--surface-control)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/20"
          />
        }
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {optimisticReadiness.title}
          </p>
          <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
            {optimisticReadiness.summary}
          </p>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)] p-6">
        <DialogTitle>Event Reminders</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before this event begins.
        </DialogDescription>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <fieldset className="space-y-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_OPTIONS.map((option) => {
              const checked = selectedChannel === option.value;
              return (
                <label
                  key={option.value}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition-colors',
                    checked
                      ? 'border-neutral-900 bg-[var(--surface-card)]'
                      : 'border-[var(--border-subtle)] bg-white hover:bg-[var(--surface-card)]',
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="reminderChannel"
                      value={option.value}
                      checked={checked}
                      onChange={() => setSelectedChannel(option.value)}
                      className="mt-0.5 accent-neutral-900"
                    />
                    <div>
                      <span className="block text-sm font-semibold text-[var(--text-primary)]">
                        {option.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                        {option.description}
                      </span>
                    </div>
                  </div>
                  {checked ? (
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-[var(--text-primary)]"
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
                <Button type="button" variant="secondary" className="min-h-11 md:min-h-9" />
              }
            >
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:min-h-9"
            >
              {isPending ? 'Saving...' : 'Save Preference'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
