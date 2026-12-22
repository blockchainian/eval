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
import { updateReminderChannelAction } from '@/features/event-detail/actions';
import type { ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

interface ReminderChannelDialogProps {
  eventSlug: string;
  title: string;
  profileComplete: boolean;
  initialChannel: ReminderChannel;
}

const REMINDER_OPTIONS: Array<{
  channel: ReminderChannel;
  description: string;
}> = [
  { channel: 'Email', description: 'Receive event reminders by email.' },
  { channel: 'SMS', description: 'Receive event reminders via text message.' },
  { channel: 'None', description: 'Do not send pre-event reminders.' },
];

export function ReminderChannelDialog({
  eventSlug,
  title,
  profileComplete,
  initialChannel,
}: ReminderChannelDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] =
    useState<ReminderChannel>(initialChannel);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(
    initialChannel,
    (_current: ReminderChannel, next: ReminderChannel) => next,
  );

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(optimisticChannel);
      setErrorMessage(null);
    }
  }

  function handleSaveReminder() {
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const result = await updateReminderChannelAction(
        eventSlug,
        selectedChannel,
      );

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setOpen(false);
    });
  }

  const profilePrefix = profileComplete ? 'Profile Complete' : 'Profile Incomplete';
  const summaryText = `${profilePrefix} · Reminder: ${optimisticChannel}`;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="flex min-h-14 w-full items-center justify-between gap-3 rounded-b-2xl px-5 py-3.5 text-left transition-colors hover:bg-black/[0.025] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-[var(--text-secondary)]">
                {title}
              </span>
              <span className="mt-0.5 block text-[13px] text-[var(--text-tertiary)]">
                {summaryText}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-[var(--text-tertiary)]"
              aria-hidden="true"
            />
          </button>
        }
      />

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <DialogTitle>Event Reminder Preferences</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before the event starts.
        </DialogDescription>

        <div
          role="radiogroup"
          aria-label="Reminder channel"
          className="mt-4 flex flex-col gap-2"
        >
          {REMINDER_OPTIONS.map(({ channel, description }) => {
            const isSelected = selectedChannel === channel;
            return (
              <button
                key={channel}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedChannel(channel)}
                className={cn(
                  'flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors',
                  isSelected
                    ? 'border-neutral-900 bg-neutral-900/[0.03]'
                    : 'border-neutral-200 hover:bg-neutral-50',
                )}
              >
                <div>
                  <span className="block text-sm font-medium text-[var(--text-primary)]">
                    {channel}
                  </span>
                  <span className="block text-xs text-[var(--text-secondary)]">
                    {description}
                  </span>
                </div>
                <span
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-full border',
                    isSelected
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300',
                  )}
                >
                  {isSelected ? <Check className="size-3" aria-hidden="true" /> : null}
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

        <div className="mt-5 flex items-center justify-end gap-2">
          <DialogClose
            render={
              <Button type="button" variant="secondary" className="min-h-11 md:min-h-9">
                Cancel
              </Button>
            }
          />
          <Button
            type="button"
            disabled={isPending}
            onClick={handleSaveReminder}
            className="min-h-11 md:min-h-9"
          >
            {isPending ? 'Saving...' : 'Save Reminder'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
