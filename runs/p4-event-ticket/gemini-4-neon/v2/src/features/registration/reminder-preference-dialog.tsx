'use client';

import { Bell, Check, ChevronRight, X } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { saveReminderChannel } from '@/features/registration/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

interface ReminderPreferenceDialogProps {
  eventSlug: string;
  readiness: RegistrationReadiness;
}

const REMINDER_OPTIONS: Array<{
  channel: ReminderChannel;
  label: string;
  description: string;
}> = [
  {
    channel: 'Email',
    label: 'Email',
    description: 'Receive event reminders in your inbox before doors open.',
  },
  {
    channel: 'SMS',
    label: 'SMS',
    description: 'Get a text message reminder shortly before the event starts.',
  },
  {
    channel: 'None',
    label: 'None',
    description: 'Turn off automated reminders for this event.',
  },
];

function formatReadinessSummary(
  readiness: RegistrationReadiness,
  channel: ReminderChannel,
): string {
  if (channel === readiness.reminderChannel) {
    return readiness.summary;
  }

  return readiness.summary.replace(
    /Reminder:\s*(Email|SMS|None)/,
    `Reminder: ${channel}`,
  );
}

export function ReminderPreferenceDialog({
  eventSlug,
  readiness,
}: ReminderPreferenceDialogProps) {
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(
    readiness.reminderChannel,
  );

  function handleSelectChannel(channel: ReminderChannel) {
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticChannel(channel);

      const result = await saveReminderChannel({
        slug: eventSlug,
        reminderChannel: channel,
      });

      if (!result.ok) {
        setErrorMessage(result.error ?? 'Could not update reminder.');
        return;
      }

      setOpen(false);
    });
  }

  const displayedSummary = formatReadinessSummary(readiness, optimisticChannel);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);

        if (!nextOpen) {
          setErrorMessage(null);
        }
      }}
    >
      <DialogTrigger className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/20">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-control)] text-[var(--text-secondary)]"
          >
            <Bell className="size-4" />
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
              {readiness.title}
            </p>
            <p className="truncate text-xs text-[var(--text-secondary)]">
              {displayedSummary}
            </p>
          </div>
        </div>

        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <DialogTitle>Event Reminder</DialogTitle>
            <DialogDescription>
              Choose how you would like to be reminded before the event starts.
            </DialogDescription>
          </div>

          <DialogClose
            aria-label="Close reminder dialog"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'size-11 shrink-0 rounded-xl md:size-8 md:rounded-lg',
            )}
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <div role="radiogroup" aria-label="Reminder channel" className="mt-4 flex flex-col gap-2">
          {REMINDER_OPTIONS.map((option) => {
            const isSelected = optimisticChannel === option.channel;

            return (
              <button
                key={option.channel}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isPending}
                onClick={() => handleSelectChannel(option.channel)}
                className={cn(
                  'flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:opacity-60',
                  isSelected
                    ? 'border-[var(--text-primary)] bg-[var(--surface-card)]'
                    : 'border-[var(--border-subtle)] bg-white hover:bg-[var(--surface-card)]',
                )}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {option.label}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {option.description}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors',
                    isSelected
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-white'
                      : 'border-neutral-300 bg-white',
                  )}
                >
                  {isSelected && <Check className="size-3" />}
                </span>
              </button>
            );
          })}
        </div>

        {errorMessage && (
          <p role="alert" className="mt-3 text-xs text-red-700">
            {errorMessage}
          </p>
        )}

        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setOpen(false)}
            className="min-h-11 md:min-h-9"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
