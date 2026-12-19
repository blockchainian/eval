'use client';

import { Check, ChevronRight } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { buttonVariants } from '@/components/ui/button';
import { updateReminderChannel } from '@/features/registration/actions';
import type { ActionState } from '@/lib/actions/action-state';
import { IDLE_ACTION_STATE } from '@/lib/actions/action-state';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { cn } from '@/utils/cn';

const REMINDER_CHANNELS: { value: ReminderChannel; hint: string }[] = [
  { value: 'Email', hint: 'Get a reminder in your inbox.' },
  { value: 'SMS', hint: 'Get a text message before the event starts.' },
  { value: 'None', hint: 'Do not send me reminders.' },
];

interface ReminderDialogProps {
  readiness: RegistrationReadiness;
}

export function ReminderDialog({ readiness }: ReminderDialogProps) {
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(readiness.reminderChannel);
  const [result, setResult] = useState<ActionState>(IDLE_ACTION_STATE);
  const [, startTransition] = useTransition();
  const idPrefix = useId();

  function handleChange(channel: ReminderChannel) {
    setResult(IDLE_ACTION_STATE);

    startTransition(async () => {
      setOptimisticChannel(channel);
      setResult(await updateReminderChannel(channel));
    });
  }

  return (
    <Dialog onOpenChange={() => setResult(IDLE_ACTION_STATE)}>
      <DialogTrigger className="group flex min-h-11 w-full items-center gap-3 rounded-lg py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20">
        <span className="min-w-0 flex-1">
          <span className="block text-base leading-6 font-medium text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)]">
            {readiness.title}
          </span>
          <span className="block text-sm leading-6 text-[var(--text-muted)]">
            {readiness.summary}
          </span>
        </span>
        <ChevronRight className="size-4 text-[var(--text-muted)]" aria-hidden />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-6">
        <DialogTitle className="text-lg">{readiness.title}</DialogTitle>
        <DialogDescription className="mt-1 text-[var(--text-secondary)]">
          Choose how we remind you before the event starts.
        </DialogDescription>

        <fieldset className="mt-5">
          <legend className="text-sm font-medium text-[var(--text-primary)]">Reminder channel</legend>
          <div role="radiogroup" aria-label="Reminder channel" className="mt-2 flex flex-col gap-2">
            {REMINDER_CHANNELS.map(({ value, hint }) => {
              const checked = optimisticChannel === value;
              const labelId = `${idPrefix}-${value}-label`;
              const hintId = `${idPrefix}-${value}-hint`;

              return (
                <label
                  key={value}
                  className={cn(
                    'relative flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-900/20',
                    checked
                      ? 'border-[var(--text-primary)] bg-white'
                      : 'border-[var(--border-strong)] hover:bg-[var(--surface-card)]',
                  )}
                >
                  <input
                    type="radio"
                    name="reminderChannel"
                    value={value}
                    checked={checked}
                    onChange={() => handleChange(value)}
                    aria-labelledby={labelId}
                    aria-describedby={hintId}
                    className="absolute inset-0 size-full cursor-pointer appearance-none rounded-xl opacity-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span id={labelId} className="block text-[15px] font-medium text-[var(--text-primary)]">
                      {value}
                    </span>
                    <span id={hintId} className="block text-[13px] text-[var(--text-secondary)]">
                      {hint}
                    </span>
                  </span>
                  <Check
                    className={cn('size-4 text-[var(--text-primary)]', checked ? 'opacity-100' : 'opacity-0')}
                    aria-hidden
                  />
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-3 min-h-5 text-sm">
          {result.status === 'error' ? (
            <p role="alert" className="text-[var(--text-danger)]">
              {result.message}
            </p>
          ) : null}
          {result.status === 'success' ? (
            <p role="status" className="text-[var(--text-success)]">
              {result.message}
            </p>
          ) : null}
        </div>

        <div className="mt-3 flex justify-end">
          <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Done</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
