'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { BellOff, Check, ChevronRight, Mail, MessageSquare } from 'lucide-react';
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
import { cn } from '@/utils/cn';

interface ReminderDialogProps {
  slug: string;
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
    description: 'Receive event reminders and updates by email.',
  },
  {
    value: 'SMS',
    label: 'SMS',
    description: 'Receive text message reminders before start time.',
  },
  {
    value: 'None',
    label: 'None',
    description: 'Turn off automatic reminders for this event.',
  },
];

function renderOptionIcon(channel: ReminderChannel) {
  if (channel === 'Email') {
    return <Mail className="size-4" aria-hidden="true" />;
  }

  if (channel === 'SMS') {
    return <MessageSquare className="size-4" aria-hidden="true" />;
  }

  return <BellOff className="size-4" aria-hidden="true" />;
}

export function ReminderDialog({
  slug,
  title,
  initialChannel,
  profileComplete,
}: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [optimisticChannel, setOptimisticChannel] =
    useOptimistic(initialChannel);

  const summary = `${profileComplete ? 'Profile Complete' : 'Profile Incomplete'} · Reminder: ${optimisticChannel}`;

  function handleSelectChannel(channel: ReminderChannel) {
    setErrorMessage(null);

    startTransition(async () => {
      setOptimisticChannel(channel);

      const result = await updateReminderAction({
        slug,
        reminderChannel: channel,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <button
            type="button"
            className="group flex min-h-11 w-full items-center justify-between gap-3 rounded-b-2xl px-5 py-4 text-left transition-colors hover:bg-black/[0.025] focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none"
          />
        }
      >
        <span className="min-w-0">
          <span className="block text-[14.5px] font-semibold text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]">
            {title}
          </span>
          <span className="mt-0.5 block text-[13px] text-[var(--text-tertiary)]">
            {summary}
          </span>
        </span>

        <ChevronRight
          className="size-4 shrink-0 text-[var(--text-tertiary)] transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-1">
          Choose how you want to be reminded before this event begins.
        </DialogDescription>

        <div className="mt-4 flex flex-col gap-2" role="radiogroup" aria-label="Reminder channel">
          {REMINDER_OPTIONS.map((option) => {
            const isSelected = optimisticChannel === option.value;

            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isPending}
                onClick={() => handleSelectChannel(option.value)}
                className={cn(
                  'flex min-h-11 items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-neutral-900/20 focus-visible:outline-none disabled:opacity-60',
                  isSelected
                    ? 'border-neutral-900 bg-neutral-900/[0.04]'
                    : 'border-neutral-200 bg-white hover:bg-neutral-50',
                )}
              >
                <span className="flex items-start gap-3">
                  <span className="mt-0.5 text-[var(--text-secondary)]">
                    {renderOptionIcon(option.value)}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-[var(--text-primary)]">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                      {option.description}
                    </span>
                  </span>
                </span>

                {isSelected ? (
                  <Check className="size-4 shrink-0 text-neutral-900" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>

        {errorMessage ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-700">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-4 flex justify-end">
          <DialogClose
            render={
              <Button type="button" variant="secondary" className="min-h-11 md:min-h-0" />
            }
          >
            Done
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
