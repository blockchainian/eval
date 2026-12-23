'use client';

import { ChevronRight, X } from 'lucide-react';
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
import { updateReminderChannelAction } from '@/features/registration/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

const REMINDER_OPTIONS: Array<{
  value: ReminderChannel;
  label: string;
  description: string;
}> = [
  {
    value: 'Email',
    label: 'Email',
    description: 'Receive event reminders in your inbox before start.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Get a quick text message reminder before check-in.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send automated reminders for this event.',
  },
];

interface ReminderSettingsDialogProps {
  eventSlug: string;
  readiness: RegistrationReadiness;
}

export function ReminderSettingsDialog({
  eventSlug,
  readiness,
}: ReminderSettingsDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    readiness.reminderChannel,
  );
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

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(optimisticReadiness.reminderChannel);
      setErrorMessage(null);
    }
  }

  function handleSave() {
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticReadiness(selectedChannel);
      const result = await updateReminderChannelAction({
        slug: eventSlug,
        reminderChannel: selectedChannel,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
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
            className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--surface-control)]/70"
          />
        }
      >
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-[var(--text-primary)]">
            {optimisticReadiness.title}
          </p>
          <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
            {optimisticReadiness.summary}
          </p>
        </div>

        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-secondary)]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>{optimisticReadiness.title}</DialogTitle>
            <DialogDescription className="mt-1">
              Choose how you would like to be reminded before the event starts.
            </DialogDescription>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close reminder settings"
                className="min-h-11 min-w-11 shrink-0 rounded-full md:min-h-8 md:min-w-8 md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Reminder channel</legend>

          {REMINDER_OPTIONS.map((option) => {
            const isSelected = selectedChannel === option.value;

            return (
              <label
                key={option.value}
                className={cn(
                  'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                  isSelected
                    ? 'border-neutral-900 bg-[var(--surface-card)]'
                    : 'border-[var(--border-subtle)] bg-white hover:bg-[var(--surface-card)]',
                )}
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => {
                    setSelectedChannel(option.value);
                  }}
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

        {errorMessage ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 md:min-h-9"
              />
            }
          >
            Cancel
          </DialogClose>
          <Button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="min-h-11 md:min-h-9"
          >
            {isPending ? 'Saving...' : 'Save Preference'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
