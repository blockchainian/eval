'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { ReminderChannel } from '@/types/event';
import { saveReminderChannel } from './registration-actions';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderChannelDialogProps {
  eventSlug: string;
  readinessTitle: string;
  readinessSummary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderChannelDialog({
  eventSlug,
  readinessTitle,
  readinessSummary,
  reminderChannel,
}: ReminderChannelDialogProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [optimisticReminderChannel, setOptimisticReminderChannel] = useOptimistic(reminderChannel);
  const [, startReminderUpdate] = useTransition();

  // The API owns the summary copy, so only the channel name inside it is swapped.
  const optimisticSummary = readinessSummary.replace(
    `: ${reminderChannel}`,
    `: ${optimisticReminderChannel}`,
  );

  function submitReminderChannel(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    const selectedReminderChannel = new FormData(submitEvent.currentTarget).get(
      'reminderChannel',
    ) as ReminderChannel;

    // Close right away so the optimistic summary is visible; failures appear below the row.
    setIsDialogOpen(false);
    setReminderError(null);
    startReminderUpdate(async () => {
      setOptimisticReminderChannel(selectedReminderChannel);
      const reminderResult = await saveReminderChannel(eventSlug, selectedReminderChannel);
      if (!reminderResult.ok) {
        setReminderError(reminderResult.error);
      }
    });
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg py-[17px] text-left text-tertiary outline-none hover:text-secondary focus-visible:ring-2 focus-visible:ring-neutral-900">
        <span className="min-w-0">
          <span className="block leading-6 font-semibold">{readinessTitle}</span>
          <span className="mt-px block text-sm leading-[21px]">{optimisticSummary}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0" />
      </DialogTrigger>

      {reminderError && (
        <p role="alert" className="pb-4 text-sm text-red-700">
          {reminderError}
        </p>
      )}

      <DialogContent>
        <form onSubmit={submitReminderChannel} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <DialogTitle>{readinessTitle}</DialogTitle>
            <DialogDescription>Choose how you want to be reminded.</DialogDescription>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-primary">Reminder channel</legend>
            <div className="flex flex-col gap-2">
              {REMINDER_CHANNELS.map((channel) => (
                <ReminderChannelOption
                  key={channel}
                  reminderChannel={channel}
                  isInitiallySelected={channel === optimisticReminderChannel}
                />
              ))}
            </div>
          </fieldset>

          <div className="flex justify-end gap-2">
            <DialogClose render={<Button variant="secondary" className="max-md:h-11" />}>
              Close
            </DialogClose>
            <Button type="submit" className="max-md:h-11">
              Save reminder
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface ReminderChannelOptionProps {
  reminderChannel: ReminderChannel;
  isInitiallySelected: boolean;
}

function ReminderChannelOption({
  reminderChannel,
  isInitiallySelected,
}: ReminderChannelOptionProps) {
  return (
    <label className="relative flex h-11 cursor-pointer items-center gap-3 px-3 text-sm text-primary">
      {/* The radio itself spans the row, making the whole option its tap target. */}
      <input
        type="radio"
        name="reminderChannel"
        value={reminderChannel}
        defaultChecked={isInitiallySelected}
        className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-lg border border-neutral-300 outline-none checked:border-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900/40"
      />
      <span
        aria-hidden
        className="pointer-events-none size-4 rounded-full border border-neutral-500 peer-checked:border-[5px] peer-checked:border-neutral-900"
      />
      {reminderChannel}
    </label>
  );
}
