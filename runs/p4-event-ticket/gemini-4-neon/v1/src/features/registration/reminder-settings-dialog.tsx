'use client';

import { useOptimistic, useState, useTransition, type FormEvent } from 'react';
import { Check, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderChannelAction } from '@/features/registration/registration-actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

interface ReminderSettingsDialogProps {
  slug: string;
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
    description: 'Receive event reminders in your inbox.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Receive a text reminder before the event starts.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send automatic event reminders.',
  },
];

function formatReadinessSummary(
  profileComplete: boolean,
  channel: ReminderChannel,
): string {
  const profileLabel = profileComplete
    ? 'Profile Complete'
    : 'Profile Incomplete';
  return `${profileLabel} · Reminder: ${channel}`;
}

export function ReminderSettingsDialog({
  slug,
  readiness,
}: ReminderSettingsDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    readiness.reminderChannel,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(
    readiness.reminderChannel,
    (_current: ReminderChannel, nextChannel: ReminderChannel) => nextChannel,
  );

  const displayedSummary = formatReadinessSummary(
    readiness.profileComplete,
    optimisticChannel,
  );

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(readiness.reminderChannel);
      setErrorMessage(null);
    }
  }

  function handleSaveReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await updateReminderChannelAction({
        slug,
        reminderChannel: selectedChannel,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setIsOpen(false);
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-b-2xl px-5 py-3.5 text-left transition-colors hover:bg-neutral-200/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/20"
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-[var(--text-primary)]">
            {readiness.title}
          </span>
          <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
            {displayedSummary}
          </span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Reminder Settings</DialogTitle>
            <DialogDescription className="mt-1">
              Choose how you would like to receive reminders for this event.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close reminder settings"
                className="size-8 rounded-full"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSaveReminder} className="mt-4 space-y-4">
          <div
            role="radiogroup"
            aria-label="Reminder channel"
            className="space-y-2"
          >
            {REMINDER_OPTIONS.map((option) => {
              const isSelected = selectedChannel === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isPending}
                  onClick={() => setSelectedChannel(option.value)}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 disabled:pointer-events-none disabled:opacity-50',
                    isSelected
                      ? 'border-neutral-900 bg-neutral-50'
                      : 'border-neutral-200 bg-white hover:bg-neutral-50',
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-[var(--text-primary)]">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                      {option.description}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-full border',
                      isSelected
                        ? 'border-neutral-900 bg-neutral-900 text-white'
                        : 'border-neutral-300 bg-white',
                    )}
                    aria-hidden="true"
                  >
                    {isSelected ? <Check className="size-3" /> : null}
                  </span>
                </button>
              );
            })}
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  className="min-h-11 md:min-h-9"
                />
              }
            >
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:min-h-9"
            >
              {isPending ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
