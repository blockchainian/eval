'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { ChevronRight, X } from 'lucide-react';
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

interface ReminderPreferenceDialogProps {
  eventSlug: string;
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
    description: 'Receive a reminder email before the event starts.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Get a text message reminder on your phone.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send event reminders.',
  },
];

export function ReminderPreferenceDialog({
  eventSlug,
  readiness,
}: ReminderPreferenceDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    readiness.reminderChannel,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic(readiness);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(readiness.reminderChannel);
      setError(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextChannel = selectedChannel;

    startTransition(async () => {
      setOptimisticReadiness({
        ...readiness,
        reminderChannel: nextChannel,
        summary: `Profile Complete · Reminder: ${nextChannel}`,
      });

      const result = await updateReminderAction({
        slug: eventSlug,
        reminderChannel: nextChannel,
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
            className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3.5 text-left transition-colors hover:bg-[var(--surface-control)]/60 active:bg-[var(--surface-control)] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none focus-visible:ring-inset"
          />
        }
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {optimisticReadiness.title}
          </p>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {optimisticReadiness.summary}
          </p>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Event Reminders</DialogTitle>
            <DialogDescription className="mt-1">
              Choose how you want to be reminded before this event begins.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close reminder preferences"
                className="size-8 shrink-0"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <fieldset className="space-y-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_OPTIONS.map((option) => {
              const checked = selectedChannel === option.value;
              return (
                <label
                  key={option.value}
                  className={
                    checked
                      ? 'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-neutral-900/25 bg-[var(--surface-card)] px-3.5 py-2.5 transition-colors'
                      : 'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 transition-colors hover:bg-[var(--surface-card)]'
                  }
                >
                  <input
                    type="radio"
                    name="reminderChannel"
                    value={option.value}
                    checked={checked}
                    onChange={() => setSelectedChannel(option.value)}
                    className="mt-1 size-4 accent-neutral-900"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[var(--text-primary)]">
                      {option.label}
                    </span>
                    <span className="block text-xs text-[var(--text-secondary)]">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={<Button type="button" variant="ghost" size="sm" />}
            >
              Cancel
            </DialogClose>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? 'Saving...' : 'Save Preference'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
