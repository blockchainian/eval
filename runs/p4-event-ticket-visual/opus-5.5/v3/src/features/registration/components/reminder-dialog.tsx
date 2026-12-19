'use client';

import { Check, ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition } from 'react';
import { ActionFeedback } from '@/components/action-feedback';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { changeReminder } from '@/features/registration/registration-actions';
import { IDLE_RESULT, type ActionResult } from '@/lib/actions/action-result';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

const REMINDER_CHANNELS: ReminderChannel[] = ['Email', 'SMS', 'None'];

/** Swaps the trailing channel of the API summary so the optimistic choice shows before the server confirms it. */
function formatSummary(summary: string, savedChannel: ReminderChannel, shownChannel: ReminderChannel): string {
  if (savedChannel === shownChannel || !summary.endsWith(savedChannel)) {
    return summary;
  }

  return `${summary.slice(0, -savedChannel.length)}${shownChannel}`;
}

export function ReminderDialog({ readiness }: { readiness: RegistrationReadiness }) {
  const [channel, setOptimisticChannel] = useOptimistic(readiness.reminderChannel);
  const [result, setResult] = useState<ActionResult>(IDLE_RESULT);
  const [isPending, startTransition] = useTransition();

  function selectChannel(next: ReminderChannel) {
    startTransition(async () => {
      setOptimisticChannel(next);
      setResult(await changeReminder(next));
    });
  }

  return (
    <Dialog onOpenChange={(open) => !open && setResult(IDLE_RESULT)}>
      <DialogTrigger className="group flex w-full items-center gap-3 rounded-lg py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base leading-6 font-semibold text-ink-tertiary group-hover:text-ink-secondary">
            {readiness.title}
          </span>
          <span className="text-sm leading-6 text-ink-tertiary" aria-live="polite">
            {formatSummary(readiness.summary, readiness.reminderChannel, channel)}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-ink-tertiary" aria-hidden />
      </DialogTrigger>
      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle className="text-lg">{readiness.title}</DialogTitle>
        <DialogDescription className="mt-1">How should we remind you before the event starts?</DialogDescription>
        <fieldset className="mt-4" disabled={isPending}>
          <legend className="text-sm font-medium text-ink">Reminder channel</legend>
          <div className="mt-2 flex flex-col gap-2">
            {REMINDER_CHANNELS.map((option) => (
              <label
                key={option}
                className={cn(
                  'relative flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-[15px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-900/20',
                  option === channel ? 'border-neutral-900 bg-neutral-50 text-ink' : 'border-neutral-200 text-ink-secondary',
                )}
              >
                <input
                  type="radio"
                  name="reminderChannel"
                  value={option}
                  checked={option === channel}
                  onChange={() => selectChannel(option)}
                  className="absolute inset-0 cursor-pointer appearance-none rounded-lg opacity-0"
                />
                <span className="flex-1">{option}</span>
                {option === channel && <Check className="size-4" aria-hidden />}
              </label>
            ))}
          </div>
        </fieldset>
        <ActionFeedback result={result} className="mt-3" />
        <div className="mt-4 flex justify-end">
          <DialogClose render={<Button className="tap-target" />}>Done</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
