'use client';

import { ChevronRight } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition, type SubmitEvent } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { updateReminderAction } from '@/features/registration/actions/registration-actions';
import { REMINDER_CHANNELS } from '@/features/registration/reminder-channels';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

interface ReadinessReminderProps {
  eventSlug: string;
  readiness: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;
}

export function ReadinessReminder({ eventSlug, readiness }: ReadinessReminderProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(readiness.reminderChannel);
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const legendId = useId();
  const summary = replaceChannel(readiness.summary, readiness.reminderChannel, optimisticChannel);

  function saveChannel(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const channel = new FormData(event.currentTarget).get('reminderChannel');
    const nextChannel = REMINDER_CHANNELS.find((option) => option === channel);
    if (!nextChannel) {
      return;
    }

    setOpen(false);
    startTransition(async () => {
      setOptimisticChannel(nextChannel);
      const result = await updateReminderAction(eventSlug, nextChannel);
      setError(result.status === 'error' ? result.message : null);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        aria-busy={isPending || undefined}
        className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-1 text-left max-md:py-2 outline-none transition-colors hover:bg-black/[0.03] focus-visible:ring-2 focus-visible:ring-neutral-900/20 motion-reduce:transition-none"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15.5px] leading-6 font-semibold text-ink-tertiary">{readiness.title}</span>
          <span className="block text-[13.5px] leading-6 text-ink-tertiary">{summary}</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-ink-tertiary" />
      </DialogTrigger>
      {error ? (
        <p role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <DialogContent>
        <DialogTitle className="text-lg">{readiness.title}</DialogTitle>
        <DialogDescription className="mt-1">How should we remind you before the event starts?</DialogDescription>
        <form onSubmit={saveChannel} className="mt-4">
          <fieldset aria-labelledby={legendId}>
            <legend id={legendId} className="sr-only">
              Reminder channel
            </legend>
            <div className="flex flex-col gap-2">
              {REMINDER_CHANNELS.map((channel) => (
                <label
                  key={channel}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-neutral-200 px-3 text-[13.5px] font-medium text-ink has-[:checked]:border-neutral-900 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-900/20"
                >
                  <input
                    type="radio"
                    name="reminderChannel"
                    value={channel}
                    defaultChecked={channel === optimisticChannel}
                    className="size-4 accent-neutral-900"
                  />
                  {channel}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5 flex justify-end gap-2">
            <DialogClose className={cn(buttonVariants({ variant: 'ghost' }), 'h-11 md:h-9')}>Cancel</DialogClose>
            <Button type="submit" className="h-11 md:h-9">
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function replaceChannel(summary: string, current: ReminderChannel, next: ReminderChannel): string {
  if (current === next || !summary.endsWith(current)) {
    return summary;
  }

  return summary.slice(0, summary.length - current.length) + next;
}
