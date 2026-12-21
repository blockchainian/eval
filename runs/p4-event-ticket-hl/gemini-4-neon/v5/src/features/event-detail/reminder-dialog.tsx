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

const REMINDER_CHANNELS: Array<{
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
    description: 'Receive a text message reminder shortly before the meetup.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send automated reminders for this event.',
  },
];

interface ReminderDialogProps {
  slug: string;
  readiness: RegistrationReadiness;
}

export function ReminderDialog({ slug, readiness }: ReminderDialogProps) {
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
      summary: `${current.profileComplete ? 'Profile Complete' : 'Profile Incomplete'} · Reminder: ${nextChannel}`,
    }),
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(optimisticReadiness.reminderChannel);
      setError(null);
    }
  }

  function handleSave() {
    setError(null);
    const nextChannel = selectedChannel;

    startTransition(async () => {
      setOptimisticReadiness(nextChannel);
      const result = await updateReminderAction({
        slug,
        reminderChannel: nextChannel,
      });

      if (!result.ok) {
        setError(result.error ?? 'Failed to update reminder preference.');
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="flex min-h-[74px] w-full items-center justify-between gap-4 py-3.5 text-left transition-colors hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20"
      >
        <div className="min-w-0">
          <p className="text-[15.5px] leading-[1.35] font-semibold text-[#848990]">
            {optimisticReadiness.title}
          </p>
          <p className="mt-1 text-[13.5px] leading-[1.35] text-[#8a8f96]">
            {optimisticReadiness.summary}
          </p>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-[#8a8f96]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)]">
        <DialogTitle>{optimisticReadiness.title}</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before the event starts.
        </DialogDescription>

        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Reminder channel</legend>
          {REMINDER_CHANNELS.map((option) => {
            const isSelected = selectedChannel === option.value;
            return (
              <label
                key={option.value}
                className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors ${
                  isSelected
                    ? 'border-neutral-900 bg-neutral-50'
                    : 'border-black/10 bg-white hover:bg-neutral-50/70'
                }`}
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={option.value}
                  checked={isSelected}
                  onChange={() => setSelectedChannel(option.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border ${
                    isSelected
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 bg-white'
                  }`}
                >
                  {isSelected ? <Check className="size-2.5 stroke-[3]" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-[#131517]">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#5c6168]">
                    {option.description}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>

        {error ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose render={<Button variant="secondary" type="button" />}>
            Cancel
          </DialogClose>
          <Button type="button" onClick={handleSave} disabled={isPending}>
            {isPending ? 'Saving...' : 'Save Reminder'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
