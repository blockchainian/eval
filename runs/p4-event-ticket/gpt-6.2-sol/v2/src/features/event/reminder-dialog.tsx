'use client';

import { ChevronRight } from 'lucide-react';
import { type FormEvent, useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import type { ReminderChannel } from '@/types/event';
import { setReminder } from './actions';
import { DialogHeading } from './dialog-heading';

const channels = ['Email', 'SMS', 'None'] as const;

type ReminderDialogProps = {
  slug: string;
  title: string;
  summary: string;
  channel: ReminderChannel;
};

export function ReminderDialog({ slug, title, summary, channel }: ReminderDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [optimisticSummary, setOptimisticSummary] = useOptimistic(summary);

  function changeOpen(next: boolean) {
    if (!pending) {
      setError(undefined);
      setOpen(next);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = new FormData(event.currentTarget).get('channel');
    const nextChannel = channels.find((value) => value === selected);
    setError(undefined);

    startTransition(async () => {
      if (nextChannel) {
        setOptimisticSummary(summary.replace(/(Reminder: )[^·]+$/, `$1${nextChannel}`));
      }

      const result = await setReminder(slug, selected);
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-neutral-950/5 active:bg-neutral-950/10">
        <span className="grid gap-0.5">
          <span className="text-sm font-semibold">{title}</span>
          <span className="text-sm text-[var(--text-secondary)]" aria-live="polite">{optimisticSummary}</span>
        </span>
        <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-[var(--text-secondary)]" />
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeading title={title} />
        <form className="grid gap-3" onSubmit={onSubmit} aria-busy={pending}>
          <fieldset className="grid gap-2" disabled={pending}>
            <legend className="mb-2 text-sm text-neutral-700">Reminder channel</legend>
            {channels.map((option) => (
              <label key={option} className="flex min-h-11 items-center gap-3 rounded-lg border border-neutral-300 px-3 text-sm hover:bg-neutral-100">
                <input type="radio" name="channel" value={option} defaultChecked={option === channel} className="size-4 accent-neutral-900" />
                {option}
              </label>
            ))}
          </fieldset>
          {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
          <Button size="lg" type="submit" disabled={pending}>Save Preferences</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
