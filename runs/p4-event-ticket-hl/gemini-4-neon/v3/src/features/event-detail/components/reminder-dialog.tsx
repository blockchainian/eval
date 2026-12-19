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
import type { ReminderChannel } from '@/types/event';

interface ReminderDialogProps {
  title: string;
  initialChannel: ReminderChannel;
  profileComplete: boolean;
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
    description: 'Receive a text message reminder before check-in.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Do not send automated event reminders.',
  },
];

export function ReminderDialog({
  title,
  initialChannel,
  profileComplete,
}: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] =
    useState<ReminderChannel>(initialChannel);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(
    initialChannel,
    (_current: ReminderChannel, next: ReminderChannel) => next,
  );

  const summaryPrefix = profileComplete ? 'Profile Complete' : 'Profile Incomplete';
  const summaryText = `${summaryPrefix} · Reminder: ${optimisticChannel}`;

  function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await updateReminderAction(selectedChannel);
      if (!result.ok) {
        setError(result.error ?? 'Unable to update reminder preference.');
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setSelectedChannel(optimisticChannel);
          setError(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <button
            type="button"
            className="flex min-h-14 w-full items-center justify-between gap-3 border-t border-black/[0.07] px-4 py-3.5 text-left transition-colors hover:bg-black/[0.02] sm:px-5"
          />
        }
      >
        <div className="min-w-0">
          <p className="text-[14px] leading-snug font-semibold text-[#5c6168]">
            {title}
          </p>
          <p className="mt-0.5 text-[13px] leading-snug text-[#656a72]">
            {summaryText}
          </p>
        </div>
        <ChevronRight
          className="size-4 shrink-0 text-[#5c6168]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="mt-1">
              Choose how you would like to be reminded before the meetup begins.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                aria-label="Close reminder preferences dialog"
                className="min-h-11 min-w-11 rounded-lg p-0 text-[#5c6168] md:size-8 md:min-h-0 md:min-w-0"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <fieldset className="space-y-2">
            <legend className="sr-only">Reminder channel</legend>
            {REMINDER_OPTIONS.map((option) => {
              const isSelected = selectedChannel === option.value;
              return (
                <label
                  key={option.value}
                  className={`flex min-h-11 cursor-pointer items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                    isSelected
                      ? 'border-[#131517] bg-[#f3f5f7]'
                      : 'border-black/10 bg-white hover:bg-neutral-50'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name="reminderChannel"
                      value={option.value}
                      checked={isSelected}
                      onChange={() => setSelectedChannel(option.value)}
                      className="mt-1 size-4 accent-[#131517]"
                    />
                    <div>
                      <span className="block text-sm font-medium text-[#131517]">
                        {option.label}
                      </span>
                      <span className="block text-xs text-[#5c6168]">
                        {option.description}
                      </span>
                    </div>
                  </div>
                  {isSelected ? (
                    <Check
                      className="mt-0.5 size-4 shrink-0 text-[#131517]"
                      aria-hidden="true"
                    />
                  ) : null}
                </label>
              );
            })}
          </fieldset>

          {error ? (
            <p role="alert" className="text-xs text-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11 md:h-9 md:min-h-0"
                />
              }
            >
              Cancel
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:h-9 md:min-h-0"
            >
              {isPending ? 'Saving...' : 'Save Preference'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
