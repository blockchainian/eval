'use client';

import { useOptimistic, useState, useTransition } from 'react';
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
import { updateReminderAction } from '@/features/event-detail/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

interface ReminderPreferenceDialogProps {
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
    description: 'Receive a reminder email before check-in opens.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Get a text message reminder with venue details.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'No automated event reminders.',
  },
];

export function ReminderPreferenceDialog({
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
      summary: `${current.profileComplete ? 'Profile Complete' : 'Profile Incomplete'} · Reminder: ${nextChannel}`,
    }),
  );

  function selectReminderChannel(channel: ReminderChannel): void {
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticReadiness(channel);

      const result = await updateReminderAction(channel);
      if (!result.ok) {
        setErrorMessage(result.error);
      }
    });
  }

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
      <DialogTrigger
        render={
          <button
            type="button"
            className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 rounded-b-2xl px-5 py-3.5 text-left transition-colors hover:bg-[rgba(19,21,23,0.03)] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none focus-visible:ring-inset"
          />
        }
      >
        <div className="min-w-0">
          <p className="text-[14px] leading-snug font-semibold text-[#131517]">
            {optimisticReadiness.title}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-[#5c6168]">
            {optimisticReadiness.summary}
          </p>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-[#878c94]"
          strokeWidth={2}
        />
      </DialogTrigger>

      <DialogContent>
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
                aria-label="Close reminder preferences dialog"
                className="-mt-1 -mr-1.5"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </div>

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
                onClick={() => selectReminderChannel(option.value)}
                className={
                  isSelected
                    ? 'flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#131517] bg-[#f8f8fa] px-3.5 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none'
                    : 'flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[rgba(19,21,23,0.09)] bg-white px-3.5 py-2.5 text-left transition-colors hover:bg-[#f8f8fa] focus-visible:ring-2 focus-visible:ring-[#131517]/25 focus-visible:outline-none'
                }
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#131517]">
                    {option.label}
                  </p>
                  <p className="text-xs text-[#5c6168]">{option.description}</p>
                </div>
                <span
                  aria-hidden="true"
                  className={
                    isSelected
                      ? 'flex size-5 shrink-0 items-center justify-center rounded-full bg-[#131517] text-white'
                      : 'size-5 shrink-0 rounded-full border border-[rgba(19,21,23,0.2)]'
                  }
                >
                  {isSelected ? (
                    <Check className="size-3" strokeWidth={2.5} />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-xs text-[#d92d20]">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-4 flex justify-end">
          <DialogClose render={<Button type="button" variant="secondary" />}>
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
