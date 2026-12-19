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
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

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
    description: 'Receive event reminders in your inbox before start time.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Receive a text message reminder before the event begins.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send automated reminders for this event.',
  },
];

export function ReminderPreferenceDialog({
  eventSlug,
  readiness,
}: ReminderPreferenceDialogProps) {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic(
    readiness,
    (current: RegistrationReadiness, nextChannel: ReminderChannel) => ({
      ...current,
      reminderChannel: nextChannel,
      summary: `Profile Complete · Reminder: ${nextChannel}`,
    }),
  );

  function handleSelectChannel(channel: ReminderChannel) {
    setErrorMessage(null);
    startTransition(async () => {
      setOptimisticReadiness(channel);
      const result = await updateReminderAction({
        slug: eventSlug,
        reminderChannel: channel,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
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
            className="flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--surface-control)]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/20"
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

      <DialogContent className="w-[min(calc(100vw-2rem),23rem)] p-5">
        <div className="flex items-center justify-between gap-2">
          <DialogTitle>{optimisticReadiness.title}</DialogTitle>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close reminder preferences"
                className="size-11 rounded-full md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <DialogDescription className="mt-1">
          Choose how you want to be reminded before this event starts.
        </DialogDescription>

        <div
          role="radiogroup"
          aria-label="Reminder channel"
          className="mt-4 space-y-2"
        >
          {REMINDER_OPTIONS.map((option) => {
            const isSelected =
              optimisticReadiness.reminderChannel === option.value;

            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isPending}
                onClick={() => handleSelectChannel(option.value)}
                className={cn(
                  'flex min-h-11 w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20',
                  isSelected
                    ? 'border-neutral-900 bg-[var(--surface-card)]'
                    : 'border-[var(--border-subtle)] bg-white hover:bg-[var(--surface-card)]',
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {option.label}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {option.description}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border',
                    isSelected
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 bg-white',
                  )}
                >
                  {isSelected ? <Check className="size-3" /> : null}
                </span>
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
