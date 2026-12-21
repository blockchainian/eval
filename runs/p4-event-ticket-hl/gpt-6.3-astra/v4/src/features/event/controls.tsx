'use client';

import { ChevronRight, Forward, UserRoundCheck, UserRoundPlus, X } from 'lucide-react';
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
import {
  contactHost,
  inviteFriend,
  reportEvent,
  setRegistration,
  setReminder,
  setSubscription,
} from './actions';

type Mutation = () => Promise<{ error?: string }>;

function useMutation() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function run(mutate: Mutation, onSuccess?: () => void) {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await mutate();
        if (result.error) {
          setError(result.error);
        } else {
          onSuccess?.();
        }
      } catch {
        setError('Something went wrong. Please try again.');
      }
    });
  }

  return {
    pending,
    run,
    setError,
    error: error && (
      <p role="alert" className="text-sm text-red-800">
        {error}
      </p>
    ),
  };
}

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const [pressed, setPressed] = useOptimistic(subscribed);
  const { pending, run, error } = useMutation();
  const Icon = pressed ? UserRoundCheck : UserRoundPlus;
  const label = pressed ? 'Unsubscribe' : 'Subscribe';

  function toggle() {
    run(() => {
      setPressed(!pressed);
      return setSubscription(!pressed);
    });
  }

  return (
    <>
      <button
        className="subscribe"
        aria-label={label}
        title={label}
        aria-pressed={pressed}
        disabled={pending}
        onClick={toggle}
      >
        <Icon size={16} />
      </button>
      {error}
    </>
  );
}

interface FormDialogProps {
  trigger: ReactNode;
  title: string;
  submit: string;
  save: (data: FormData) => ReturnType<Mutation>;
  children: ReactNode;
  destructive?: boolean;
}

function FormDialog({ trigger, title, submit, save, children, destructive }: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const { pending, run, error, setError } = useMutation();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          setOpen(next);
          setError(undefined);
        }
      }}
    >
      {trigger}
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <div className="mb-3 flex items-center justify-between gap-2">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose
            aria-label="Close"
            disabled={pending}
            className="grid size-11 place-items-center rounded-full hover:bg-neutral-100"
          >
            <X size={18} />
          </DialogClose>
        </div>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            run(
              () => save(data),
              () => setOpen(false),
            );
          }}
        >
          {children}
          {error}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={pending}
            variant={destructive ? 'destructive' : 'default'}
          >
            {submit}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const messages = {
  invite: { title: 'Invite a Friend', label: 'Email', submit: 'Send Invite', send: inviteFriend },
  contact: {
    title: 'Contact the Host',
    label: 'Message',
    submit: 'Send Message',
    send: contactHost,
  },
  report: { title: 'Report Event', label: 'Reason', submit: 'Submit Report', send: reportEvent },
};

export function MessageDialog({ kind }: { kind: keyof typeof messages }) {
  const { title, label, submit, send } = messages[kind];
  const field = 'min-h-11 w-full rounded-lg border border-neutral-500 p-2 text-base';

  return (
    <FormDialog
      title={title}
      submit={submit}
      save={(data) => send(String(data.get('value') ?? ''))}
      trigger={
        <DialogTrigger className={kind === 'invite' ? 'action invite' : kind}>
          {kind === 'invite' && <Forward size={16} />}
          {title}
        </DialogTrigger>
      }
    >
      <label className="grid gap-2 text-sm">
        {label}
        {kind === 'invite' ? (
          <input type="email" name="value" required className={field} />
        ) : (
          <textarea name="value" required rows={4} className={field} />
        )}
      </label>
    </FormDialog>
  );
}

const channels = ['Email', 'SMS', 'None'] as const;

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [channel, select] = useOptimistic(readiness.reminderChannel);

  function save(data: FormData) {
    const next = channels.find((choice) => choice === data.get('channel'));
    if (!next) {
      return Promise.resolve({ error: 'Choose a reminder channel.' });
    }

    select(next);
    return setReminder(next);
  }

  return (
    <FormDialog
      title={readiness.title}
      submit="Save"
      save={save}
      trigger={
        <DialogTrigger className="reminder">
          <span>
            <strong>{readiness.title}</strong>
            <span>{readiness.summary.replace(readiness.reminderChannel, channel)}</span>
          </span>
          <ChevronRight size={16} />
        </DialogTrigger>
      }
    >
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm text-neutral-600">Reminder channel</legend>
        {channels.map((choice) => (
          <label
            key={choice}
            className="flex min-h-11 items-center gap-3 rounded-lg bg-neutral-100 px-3"
          >
            <input
              type="radio"
              name="channel"
              value={choice}
              className="size-5"
              defaultChecked={readiness.reminderChannel === choice}
            />
            {choice}
          </label>
        ))}
      </fieldset>
    </FormDialog>
  );
}

export function RegistrationChange({ cancelled }: { cancelled: boolean }) {
  const { pending, run, error } = useMutation();
  if (cancelled) {
    return (
      <>
        <button
          className="action restore"
          disabled={pending}
          onClick={() => run(() => setRegistration('going'))}
        >
          Register Again
        </button>
        {error}
      </>
    );
  }

  return (
    <FormDialog
      title="Cancel registration?"
      submit="Cancel Registration"
      destructive
      save={() => setRegistration('cancelled')}
      trigger={<DialogTrigger className="cancel">canceling your registration</DialogTrigger>}
    >
      <DialogDescription>
        Your ticket will become invalid and the host will be notified.
      </DialogDescription>
    </FormDialog>
  );
}
