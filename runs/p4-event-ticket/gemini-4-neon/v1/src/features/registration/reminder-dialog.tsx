'use client';

import { ChevronRight } from 'lucide-react';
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
import { updateReminderAction } from '@/features/registration/registration-actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const REMINDER_OPTIONS: {
  channel: ReminderChannel;
  label: string;
  description: string;
}[] = [
  {
    channel: 'Email',
    label: 'Email',
    description: 'Receive a reminder email before the event starts.',
  },
  {
    channel: 'SMS',
    label: 'SMS',
    description: 'Get a text message reminder before check-in opens.',
  },
  {
    channel: 'None',
    label: 'None',
    description: 'Do not send automated reminders for this event.',
  },
];

interface ReminderDialogProps {
  readiness: RegistrationReadiness;
}

function formatReadinessSummary(
  profileComplete: boolean,
  channel: ReminderChannel,
): string {
  const profileLabel = profileComplete
    ? 'Profile Complete'
    : 'Profile Incomplete';
  return `${profileLabel} · Reminder: ${channel}`;
}

export function ReminderDialog({ readiness }: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    readiness.reminderChannel,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [optimisticReadiness, setOptimisticReadiness] = useOptimistic(
    {
      reminderChannel: readiness.reminderChannel,
      summary: readiness.summary,
    },
    (
      _current,
      nextChannel: ReminderChannel,
    ): { reminderChannel: ReminderChannel; summary: string } => ({
      reminderChannel: nextChannel,
      summary: formatReadinessSummary(readiness.profileComplete, nextChannel),
    }),
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(optimisticReadiness.reminderChannel);
      setErrorMessage(null);
    }
  }

  function handleSaveReminder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticReadiness(selectedChannel);
      const result = await updateReminderAction(selectedChannel);

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors outline-none hover:bg-black/[0.02] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-neutral-900/20">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-[#5c6168]">
            {readiness.title}
          </p>
          <p className="mt-0.5 text-[12.5px] text-[#5c6168]">
            {optimisticReadiness.summary}
          </p>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-[#5c6168]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle className="text-[16px] font-semibold text-[#131517]">
          Event Reminder
        </DialogTitle>
        <DialogDescription className="mt-1 text-[13px] text-[#5c6168]">
          Choose how you want to be reminded before the event begins.
        </DialogDescription>

        <form onSubmit={handleSaveReminder} className="mt-4 space-y-4">
          <fieldset className="space-y-2">
            <legend className="sr-only">Reminder delivery channel</legend>
            {REMINDER_OPTIONS.map((option) => {
              const isSelected = selectedChannel === option.channel;
              return (
                <label
                  key={option.channel}
                  className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-neutral-200 px-3.5 py-2.5 transition-colors hover:bg-neutral-50 has-[:checked]:border-neutral-900 has-[:checked]:bg-neutral-50"
                >
                  <input
                    type="radio"
                    name="reminderChannel"
                    value={option.channel}
                    checked={isSelected}
                    onChange={() => setSelectedChannel(option.channel)}
                    className="mt-1 size-4 accent-neutral-900"
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-medium text-[#131517]">
                      {option.label}
                    </span>
                    <span className="block text-[12px] text-[#5c6168]">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          {errorMessage ? (
            <p role="alert" className="text-[13px] font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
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
              {isPending ? 'Saving...' : 'Save Reminder'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
