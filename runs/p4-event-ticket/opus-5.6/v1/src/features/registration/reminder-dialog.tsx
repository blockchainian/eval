'use client';

import { ChevronRight } from 'lucide-react';
import { type SubmitEvent, useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogDismissButton,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ErrorMessage } from '@/components/ui/text-field';
import { updateReminderChannelAction } from '@/features/registration/actions';
import type { ReminderChannel } from '@/types/event';

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];

interface ReminderDialogProps {
  eventSlug: string;
  readinessTitle: string;
  readinessSummary: string;
  reminderChannel: ReminderChannel;
}

export function ReminderDialog({
  eventSlug,
  readinessTitle,
  readinessSummary,
  reminderChannel,
}: ReminderDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(reminderChannel);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // The API owns the summary wording; only the channel name is swapped while a save is in flight.
  const optimisticSummary = readinessSummary.replace(
    `Reminder: ${reminderChannel}`,
    `Reminder: ${optimisticChannel}`,
  );

  function saveReminderChannel(nextChannel: ReminderChannel) {
    setIsOpen(false);
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticChannel(nextChannel);
      const result = await updateReminderChannelAction({
        eventSlug,
        reminderChannel: nextChannel,
      });

      if (!result.ok) {
        setErrorMessage(result.errorMessage);
      }
    });
  }

  return (
    <div className="border-t border-hairline">
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogTrigger className="group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-b-2xl px-4 py-3 text-left transition-colors hover:bg-control focus-ring focus-visible:-outline-offset-2 active:bg-neutral-200 md:px-5">
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{readinessTitle}</span>
            <span className="block text-sm text-ink-muted">{optimisticSummary}</span>
          </span>
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 text-ink-muted transition-colors group-hover:text-ink"
          />
        </DialogTrigger>

        <DialogContent>
          <DialogDismissButton />
          <DialogTitle className="pr-10">Event Reminder</DialogTitle>
          <DialogDescription className="mt-1">
            Choose how you want to be reminded before the event.
          </DialogDescription>

          <ReminderForm currentChannel={optimisticChannel} onSave={saveReminderChannel} />
        </DialogContent>
      </Dialog>

      {errorMessage && (
        <div className="px-4 pb-3 md:px-5">
          <ErrorMessage>{errorMessage}</ErrorMessage>
        </div>
      )}
    </div>
  );
}

interface ReminderFormProps {
  currentChannel: ReminderChannel;
  onSave: (reminderChannel: ReminderChannel) => void;
}

function ReminderForm({ currentChannel, onSave }: ReminderFormProps) {
  const [selectedChannel, setSelectedChannel] = useState(currentChannel);

  function submitSelectedChannel(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave(selectedChannel);
  }

  return (
    <form onSubmit={submitSelectedChannel} className="mt-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Reminder channel</legend>

        {reminderChannels.map((channel) => (
          <label
            key={channel}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-neutral-300 px-3.5 text-sm font-medium transition-colors hover:bg-neutral-50 has-checked:border-ink has-checked:bg-neutral-100"
          >
            <input
              type="radio"
              name="reminderChannel"
              value={channel}
              checked={selectedChannel === channel}
              onChange={() => setSelectedChannel(channel)}
              className="size-4 accent-ink focus-ring"
            />
            {channel}
          </label>
        ))}
      </fieldset>

      <Button type="submit" className="mt-4 w-full">
        Save
      </Button>
    </form>
  );
}
