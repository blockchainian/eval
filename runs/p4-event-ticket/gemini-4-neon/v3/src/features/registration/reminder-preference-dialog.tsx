'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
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

interface ReminderPreferenceDialogProps {
  readiness: RegistrationReadiness;
}

const REMINDER_CHANNEL_OPTIONS: ReadonlyArray<{
  channel: ReminderChannel;
  description: string;
}> = [
  {
    channel: 'Email',
    description: 'Receive event reminders via email before start time.',
  },
  {
    channel: 'SMS',
    description: 'Receive a text message reminder before the event begins.',
  },
  {
    channel: 'None',
    description: 'Do not send automated reminders for this event.',
  },
];

export function ReminderPreferenceDialog({
  readiness,
}: ReminderPreferenceDialogProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<ReminderChannel>(
    readiness.reminderChannel,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(
    readiness.reminderChannel,
  );

  const profileStatusText = readiness.profileComplete
    ? 'Profile Complete'
    : 'Profile Incomplete';
  const optimisticSummary = `${profileStatusText} · Reminder: ${optimisticChannel}`;

  function handleOpenChange(nextOpen: boolean) {
    setIsDialogOpen(nextOpen);
    if (nextOpen) {
      setSelectedChannel(readiness.reminderChannel);
      setErrorMessage(null);
    }
  }

  function handleSavePreference() {
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticChannel(selectedChannel);
      const actionResult = await updateReminderChannelAction(selectedChannel);

      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
        return;
      }

      setIsDialogOpen(false);
    });
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-black/[0.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#131517]/25 max-md:min-h-[56px] motion-reduce:transition-none"
      >
        <span>
          <span className="block text-[14px] font-medium text-[#5c6168]">
            {readiness.title}
          </span>
          <span className="mt-0.5 block text-[13px] text-[#5c6168]">
            {optimisticSummary}
          </span>
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-[#5c6168]"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle>Reminder Preference</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before this event starts.
        </DialogDescription>

        <fieldset className="mt-4 space-y-2">
          <legend className="sr-only">Reminder channel</legend>
          {REMINDER_CHANNEL_OPTIONS.map((option) => {
            const isSelected = selectedChannel === option.channel;
            return (
              <label
                key={option.channel}
                className={cn(
                  'flex min-h-[44px] cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors motion-reduce:transition-none',
                  isSelected
                    ? 'border-[#131517] bg-neutral-50'
                    : 'border-neutral-200 hover:bg-neutral-50/70',
                )}
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={option.channel}
                  checked={isSelected}
                  onChange={() => {
                    setSelectedChannel(option.channel);
                  }}
                  className="mt-1 size-4 accent-[#131517]"
                />
                <span className="block">
                  <span className="block text-[14px] font-medium text-[#131517]">
                    {option.channel}
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[#5c6168]">
                    {option.description}
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-[13px] text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <DialogClose
            type="button"
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'max-md:min-h-[44px]',
            )}
          >
            Cancel
          </DialogClose>
          <Button
            type="button"
            disabled={isSaving}
            onClick={handleSavePreference}
            className="max-md:min-h-[44px]"
          >
            {isSaving ? 'Saving...' : 'Save Reminder'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
