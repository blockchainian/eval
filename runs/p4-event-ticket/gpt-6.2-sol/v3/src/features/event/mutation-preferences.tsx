'use client';

import { Bell, BellRing, ChevronRight } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { updateEvent } from '@/features/event/actions';
import { fieldClass, MutationDialog, MutationError } from '@/features/event/mutation-dialog';
import type { ReminderChannel } from '@/types/event';

export function SubscriptionToggle({ subscribed }: { subscribed: boolean }) {
  const [pressed, setPressed] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const label = pressed ? 'Subscribed' : 'Subscribe';

  function toggle() {
    startTransition(async () => {
      setError(undefined);
      setPressed(!pressed);
      const result = await updateEvent({ kind: 'subscription', subscribed: !pressed });
      if (!result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <>
      <Button
        size="icon"
        variant={pressed ? 'secondary' : 'outline'}
        className="action-control rounded-full"
        aria-label={label}
        title={label}
        aria-pressed={pressed}
        disabled={pending}
        onClick={toggle}
      >
        {pressed ? <BellRing size={17} aria-hidden /> : <Bell size={17} aria-hidden />}
      </Button>
      {error && (
        <div className="col-span-full">
          <MutationError error={error} />
        </div>
      )}
    </>
  );
}

const channels: readonly ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({
  title,
  summary,
  channel,
}: {
  title: string;
  summary: string;
  channel: ReminderChannel;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [optimisticChannel, setOptimisticChannel] = useOptimistic(channel);
  const [error, setError] = useState<string>();
  const reminderSummary = summary.endsWith(channel)
    ? summary.slice(0, -channel.length) + optimisticChannel
    : summary;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selection = new FormData(event.currentTarget).get('channel') as ReminderChannel;

    startTransition(async () => {
      setError(undefined);
      setOptimisticChannel(selection);
      const result = await updateEvent({ kind: 'reminder', channel: selection });
      if (result.ok) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) {
        setError(undefined);
      }
      setOpen(next);
    }}>
      <DialogTrigger className="readiness-row">
        <span className="min-w-0">
          <strong className="block">{title}</strong>
          <span className="block text-sm text-[var(--text-secondary)]" aria-live="polite">{reminderSummary}</span>
        </span>
        <ChevronRight size={18} className="shrink-0" aria-hidden />
      </DialogTrigger>
      <MutationDialog title={title}>
        <form onSubmit={save}>
          <label htmlFor={id} className="mb-2 block text-sm font-medium">Reminder channel</label>
          <select id={id} name="channel" defaultValue={channel} className={fieldClass}>
            {channels.map((option) => <option key={option}>{option}</option>)}
          </select>
          {error && <MutationError error={error} />}
          <div className="mt-4 flex justify-end">
            <Button type="submit" size="lg" disabled={pending}>Save Reminder</Button>
          </div>
        </form>
      </MutationDialog>
    </Dialog>
  );
}
