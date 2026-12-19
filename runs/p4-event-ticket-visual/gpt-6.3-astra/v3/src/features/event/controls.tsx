'use client';

import { ChevronRight, Forward, UserCheck, UserPlus } from 'lucide-react';
import { type ReactNode, useOptimistic, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness } from '@/types/event';
import { changeEvent, type EventChange } from './actions';

function useEventChange(onStart?: (change: EventChange) => void) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(change: EventChange, onSuccess?: () => void) {
    setError(null);
    startTransition(async () => {
      onStart?.(change);
      const message = await changeEvent(change);
      if (message) {
        setError(message);
      } else {
        onSuccess?.();
      }
    });
  }

  return {
    pending,
    submit,
    clearError: () => setError(null),
    alert: error && <p role="alert" className="text-sm text-red-800">{error}</p>,
  };
}

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const [pressed, setPressed] = useOptimistic(subscribed);
  const { pending, submit, alert } = useEventChange(() => setPressed(!pressed));
  const Icon = pressed ? UserCheck : UserPlus;

  return (
    <>
      <button
        className="subscribe"
        aria-label="Subscribe"
        aria-pressed={pressed}
        disabled={pending}
        onClick={() => submit({ type: 'subscribe', subscribed: !pressed })}
      >
        <Icon size={15} />
      </button>
      {alert}
    </>
  );
}

interface ChangeDialogProps {
  className: string;
  trigger: ReactNode;
  title: string;
  children: ReactNode;
  confirm: string;
  cancelling?: boolean;
  onStart?: (change: EventChange) => void;
  getChange: (data: FormData) => EventChange;
}

function ChangeDialog({
  className, trigger, title, children, confirm, cancelling, getChange, onStart,
}: ChangeDialogProps) {
  const [open, setOpen] = useState(false);
  const { pending, submit, alert, clearError } = useEventChange(onStart);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          clearError();
          setOpen(next);
        }
      }}
    >
      <DialogTrigger className={className}>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle className="mb-4 text-lg">{title}</DialogTitle>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submit(getChange(new FormData(event.currentTarget)), () => setOpen(false));
          }}
        >
          {children}
          {alert}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose disabled={pending} className="min-h-11 rounded-lg px-3 text-sm hover:bg-neutral-100">
              {cancelling ? 'Keep Registration' : 'Cancel'}
            </DialogClose>
            <Button type="submit" disabled={pending} size="lg" variant={cancelling ? 'destructive' : 'default'}>
              {confirm}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [summary, setSummary] = useOptimistic(readiness.summary);

  return (
    <ChangeDialog
      className="reminder"
      trigger={
        <>
          <div>
            <strong>{readiness.title}</strong>
            <span>{summary}</span>
          </div>
          <ChevronRight size={16} />
        </>
      }
      title={readiness.title}
      confirm="Save"
      onStart={(change) => {
        if (change.type === 'reminder') {
          setSummary(readiness.summary.replace(readiness.reminderChannel, change.channel));
        }
      }}
      getChange={(data) => ({
        type: 'reminder',
        channel: data.get('channel') as RegistrationReadiness['reminderChannel'],
      })}
    >
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm text-neutral-600">Reminder channel</legend>
        {['Email', 'SMS', 'None'].map((channel) => (
          <label key={channel} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg bg-neutral-100 px-3">
            <input
              type="radio"
              name="channel"
              value={channel}
              defaultChecked={channel === readiness.reminderChannel}
              className="size-4 accent-black"
            />
            {channel}
          </label>
        ))}
      </fieldset>
    </ChangeDialog>
  );
}

const fieldStyle = 'mt-2 block min-h-11 w-full rounded-lg border border-neutral-500 p-2 text-base';

export function Invite() {
  const title = 'Invite a Friend';
  return (
    <ChangeDialog
      className="action invite"
      trigger={<><Forward size={15} />{title}</>}
      title={title}
      confirm="Send Invite"
      getChange={(data) => ({ type: 'invite', email: String(data.get('email')) })}
    >
      <label className="text-sm">
        Email
        <input className={fieldStyle} type="email" name="email" required />
      </label>
    </ChangeDialog>
  );
}

export function Contact() {
  const title = 'Contact the Host';
  return (
    <ChangeDialog
      className="contact"
      trigger={title}
      title={title}
      confirm="Send Message"
      getChange={(data) => ({ type: 'contact', message: String(data.get('message')) })}
    >
      <label className="text-sm">
        Message
        <textarea className={fieldStyle} rows={4} name="message" required />
      </label>
    </ChangeDialog>
  );
}

export function Report() {
  const title = 'Report Event';
  return (
    <ChangeDialog
      className="report"
      trigger={title}
      title={title}
      confirm="Submit Report"
      getChange={(data) => ({ type: 'report', reason: String(data.get('reason')) })}
    >
      <label className="text-sm">
        Reason
        <textarea className={fieldStyle} rows={4} name="reason" required />
      </label>
    </ChangeDialog>
  );
}

export function Cancel() {
  return (
    <ChangeDialog
      className="cancel"
      cancelling
      trigger="canceling your registration"
      title="Cancel registration?"
      confirm="Cancel Registration"
      getChange={() => ({ type: 'cancel' })}
    >
      <DialogDescription>Your ticket will no longer be valid.</DialogDescription>
    </ChangeDialog>
  );
}

export function Restore() {
  const { pending, submit, alert } = useEventChange();
  return (
    <>
      <button className="action" disabled={pending} onClick={() => submit({ type: 'restore' })}>
        Register Again
      </button>
      {alert}
    </>
  );
}
