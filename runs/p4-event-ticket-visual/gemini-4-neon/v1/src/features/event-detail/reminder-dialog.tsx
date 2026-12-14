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
    description: 'Get a text message reminder shortly before doors open.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send reminder notifications for this event.',
  },
];

export function ReminderDialog({ eventSlug, readiness }: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic(
    readiness,
    (current: RegistrationReadiness, nextChannel: ReminderChannel) => ({
      ...current,
      reminderChannel: nextChannel,
      summary: `${current.profileComplete ? 'Profile Complete' : 'Profile Incomplete'} · Reminder: ${nextChannel}`,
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
            className="flex min-h-14 w-full items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3.5 text-left transition-colors hover:bg-black/[0.02]"
          />
        }
      >
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-[var(--text-secondary)]">
            {optimisticReadiness.title}
          </p>
          <p className="mt-0.5 text-[13px] text-[var(--text-tertiary)]">
            {optimisticReadiness.summary}
          </p>
        </div>

        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-tertiary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)] p-6">
        <DialogTitle>{optimisticReadiness.title}</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you would like to be reminded before the event begins.
        </DialogDescription>

        <div
          role="radiogroup"
          aria-label="Reminder channel"
          className="mt-4 flex flex-col gap-2"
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
                onClick={() => {
                  handleSelectChannel(option.value);
                }}
                className={cn(
                  'flex min-h-14 w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors',
                  isSelected
                    ? 'border-neutral-900 bg-neutral-50'
                    : 'border-neutral-200 bg-white hover:bg-neutral-50',
                )}
              >
                <div>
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

        <div className="mt-5 flex justify-end">
          <DialogClose
            render={
              <Button
                type="button"
                variant="secondary"
                className="h-11 md:h-9"
              />
            }
          >
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
