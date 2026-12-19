'use client';

import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { ChevronRight } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition, type SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderAction } from '@/features/event/actions';
import type { ReminderChannel } from '@/types/event';

interface ReminderChannelDialogProps {
  title: string;
  summary: string;
  channel: ReminderChannel;
}

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];

function formatSummary(
  summary: string,
  savedChannel: ReminderChannel,
  displayedChannel: ReminderChannel,
): string {
  if (displayedChannel === savedChannel) {
    return summary;
  }

  const savedLabel = `Reminder: ${savedChannel}`;
  const displayedLabel = `Reminder: ${displayedChannel}`;
  if (summary.includes(savedLabel)) {
    return summary.replace(savedLabel, displayedLabel);
  }
  return displayedLabel;
}

export function ReminderChannelDialog({ title, summary, channel }: ReminderChannelDialogProps) {
  const groupLabelId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ReminderChannel>(channel);
  const [error, setError] = useState<string | null>(null);
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(channel);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setDraft(optimisticChannel);
    }
  }

  function saveChannel(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setOpen(false);
    if (draft === optimisticChannel) {
      return;
    }

    const nextChannel = draft;
    setError(null);
    startTransition(async () => {
      setOptimisticChannel(nextChannel);
      const result = await updateReminderAction(nextChannel);
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger
          aria-busy={isPending}
          className="flex w-full items-center gap-3 rounded-b-2xl px-4 py-3 text-left transition-colors outline-none hover:bg-control/60 focus-visible:bg-control/60 focus-visible:ring-2 focus-visible:ring-ink/15 focus-visible:ring-inset max-md:min-h-11"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-medium text-ink">{title}</span>
            <span className="truncate text-sm text-ink-secondary">
              {formatSummary(summary, channel, optimisticChannel)}
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-ink-secondary" aria-hidden />
        </DialogTrigger>
        <DialogContent className="w-[min(calc(100vw-2rem),22rem)]">
          <DialogTitle>Event Reminders</DialogTitle>
          <DialogDescription className="mt-1">
            Choose how you want to be reminded before the event starts.
          </DialogDescription>
          <form onSubmit={saveChannel} className="mt-4 flex flex-col gap-4">
            <span id={groupLabelId} className="sr-only">
              Reminder channel
            </span>
            <RadioGroup<ReminderChannel>
              value={draft}
              onValueChange={setDraft}
              aria-labelledby={groupLabelId}
              className="flex flex-col gap-2"
            >
              {reminderChannels.map((option) => (
                <label
                  key={option}
                  className="flex h-11 cursor-pointer items-center gap-3 rounded-lg border border-line bg-elevated px-3 text-sm text-ink transition-colors hover:bg-control/50 has-[[data-checked]]:border-ink/40"
                >
                  <Radio.Root
                    value={option}
                    className="flex size-[18px] shrink-0 items-center justify-center rounded-full border border-ink/30 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink/20 focus-visible:ring-offset-1 data-[checked]:border-ink data-[checked]:bg-ink"
                  >
                    <Radio.Indicator className="size-1.5 rounded-full bg-white" />
                  </Radio.Root>
                  {option}
                </label>
              ))}
            </RadioGroup>
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button variant="ghost" className="max-md:h-11" />}>
                Cancel
              </DialogClose>
              <Button type="submit" className="max-md:h-11">
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      {error ? (
        <p role="alert" className="px-4 pb-3 text-xs text-accent-event">
          {error}
        </p>
      ) : null}
    </>
  );
}
