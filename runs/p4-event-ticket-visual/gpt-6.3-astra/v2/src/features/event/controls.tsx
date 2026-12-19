'use client';

import { ChevronRight, Forward, UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness } from '@/types/event';
import { mutateEvent, type EventMutation } from './actions';
import styles from './controls.module.css';

function useEventMutation() {
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);

  function submit(input: EventMutation, optimistic?: () => void) {
    setFailed(false);
    startTransition(async () => {
      optimistic?.();
      const saved = await mutateEvent(input).catch(() => false);
      setFailed(!saved);
      if (saved) {
        setOpen(false);
      }
    });
  }

  function onOpenChange(next: boolean) {
    if (!pending) {
      setFailed(false);
      setOpen(next);
    }
  }

  const error = failed && <span role="alert" className={styles.error}>Unable to save. Please try again.</span>;
  return { submit, pending, error, dialog: { open, onOpenChange } };
}

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const [active, setActive] = useOptimistic(subscribed);
  const { submit, pending, error } = useEventMutation();
  const Icon = active ? UserRoundCheck : UserRoundPlus;

  return (
    <div className="relative">
      <button
        className={styles.subscribe}
        aria-label="Subscribe"
        aria-pressed={active}
        title={active ? 'Unsubscribe' : 'Subscribe'}
        disabled={pending}
        onClick={() => submit({ kind: 'subscribe', value: !active }, () => setActive(!active))}
      >
        <Icon size={16} />
      </button>
      {error && <div className="absolute right-0 w-44 rounded-lg bg-white p-2 shadow">{error}</div>}
    </div>
  );
}

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const { submit, pending, error, dialog } = useEventMutation();
  const [channel, setChannel] = useOptimistic(readiness.reminderChannel);

  return (
    <Dialog {...dialog}>
      <DialogTrigger className={styles.reminder}>
        <span>
          <strong>{readiness.title}</strong>
          {readiness.summary.replace(readiness.reminderChannel, channel)}
        </span>
        <ChevronRight size={16} />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{readiness.title}</DialogTitle>
        <DialogDescription>Choose how to receive your reminder.</DialogDescription>
        <div className="my-4 grid grid-cols-3 gap-2">
          {(['Email', 'SMS', 'None'] as const).map((value) => (
            <Button
              key={value}
              variant={value === channel ? 'default' : 'secondary'}
              size="lg"
              aria-pressed={value === channel}
              disabled={pending}
              onClick={() => submit({ kind: 'reminder', value }, () => setChannel(value))}
            >
              {value}
            </Button>
          ))}
        </div>
        {error}
        <DialogClose className={styles.dismiss}>Close</DialogClose>
      </DialogContent>
    </Dialog>
  );
}

const prompts = {
  invite: { title: 'Invite a Friend', label: 'Email', submit: 'Send Invite' },
  contact: { title: 'Contact the Host', label: 'Message', submit: 'Send Message' },
  report: { title: 'Report Event', label: 'Reason', submit: 'Submit Report' },
  cancel: { title: 'Cancel registration?', label: 'Your ticket will no longer be valid.', submit: 'Cancel Registration' },
};

export function EventAction({ kind }: { kind: keyof typeof prompts | 'restore' }) {
  const { submit, pending, error, dialog } = useEventMutation();
  if (kind === 'restore') {
    return (
      <>
        <Button size="lg" disabled={pending} onClick={() => submit({ kind })}>Register Again</Button>
        {error}
      </>
    );
  }

  const prompt = prompts[kind];
  const cancelling = kind === 'cancel';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (kind === 'cancel') {
      submit({ kind });
    } else {
      const value = new FormData(event.currentTarget).get('value');
      submit({ kind, value: String(value).trim() });
    }
  };

  return (
    <Dialog {...dialog}>
      <DialogTrigger className={kind === 'invite' ? 'action invite' : cancelling ? styles.cancel : styles.link}>
        {kind === 'invite' && <Forward size={16} />}
        {cancelling ? 'canceling your registration' : prompt.title}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{prompt.title}</DialogTitle>
        <form onSubmit={handleSubmit} className="mt-3 grid gap-4">
          {cancelling ? (
            <DialogDescription>{prompt.label}</DialogDescription>
          ) : (
            <label className="grid gap-2 text-sm">
              {prompt.label}
              {kind === 'invite' ? (
                <input className={styles.input} name="value" type="email" required />
              ) : (
                <textarea className={styles.input} name="value" rows={4} required />
              )}
            </label>
          )}
          {error}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose className={styles.dismiss} disabled={pending}>
              {cancelling ? 'Keep Ticket' : 'Cancel'}
            </DialogClose>
            <Button
              type="submit"
              size="lg"
              variant={cancelling || kind === 'report' ? 'destructive' : 'default'}
              disabled={pending}
            >
              {prompt.submit}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
