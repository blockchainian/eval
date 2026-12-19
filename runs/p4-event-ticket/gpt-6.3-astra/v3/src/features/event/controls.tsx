'use client';

import { BellPlus, BellRing, ChevronRight } from 'lucide-react';
import { useOptimistic, useState, useTransition, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness } from '@/types/event';
import { updateEvent } from './actions';

function ErrorMessage({ message }: { message: string | null }) {
  return message && <p role="alert" className="text-sm text-red-800">{message}</p>;
}

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const [active, setActive] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const label = active ? 'Subscribed' : 'Subscribe';

  function toggle() {
    startTransition(async () => {
      setActive(!active);
      setError(await updateEvent({ kind: 'subscribe', subscribed: !active }));
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="icon"
        variant="secondary"
        className="rounded-full max-md:size-11"
        aria-pressed={active}
        aria-label={label}
        title={label}
        disabled={pending}
        onClick={toggle}
      >
        {active ? <BellRing size={17} /> : <BellPlus size={17} />}
      </Button>
      <ErrorMessage message={error} />
    </div>
  );
}

export function Restore() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function restore() {
    startTransition(async () => {
      setError(await updateEvent({ kind: 'restore' }));
    });
  }

  return (
    <>
      <Button className="max-md:h-11" disabled={pending} onClick={restore}>Register Again</Button>
      <ErrorMessage message={error} />
    </>
  );
}

interface FormDialogProps {
  trigger: ReactNode;
  className?: string;
  title: string;
  children: ReactNode;
  submit: string;
  destructive?: boolean;
  save: (data: FormData) => Promise<string | null>;
}

function FormDialog({ trigger, className, title, children, submit, destructive, save }: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function send(data: FormData) {
    setError(null);
    startTransition(async () => {
      const message = await save(data);
      if (message) {
        setError(message);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      setOpen(next);
      setError(null);
    }}>
      <DialogTrigger className={className} disabled={pending}>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{title}</DialogTitle>
        <form className="mt-4 grid gap-4" noValidate onSubmit={(event) => {
          event.preventDefault();
          send(new FormData(event.currentTarget));
        }}>
          {children}
          <ErrorMessage message={error} />
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose className={buttonVariants({ variant: 'secondary', className: 'max-md:h-11' })}>
              Close
            </DialogClose>
            <Button
              type="submit"
              variant={destructive ? 'destructive' : 'default'}
              disabled={pending}
              className="max-md:h-11"
            >
              {submit}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type ReminderProps = Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;
const channels = ['Email', 'SMS', 'None'] as const;

export function Reminder({ title, summary, reminderChannel }: ReminderProps) {
  const [channel, setChannel] = useOptimistic(reminderChannel);

  function save(data: FormData) {
    const next = channels.find((choice) => choice === data.get('channel')) ?? reminderChannel;
    setChannel(next);
    return updateEvent({ kind: 'reminder', channel: next });
  }

  return (
    <FormDialog
      title={title}
      submit="Save"
      save={save}
      className="flex w-full items-center justify-between gap-2 rounded-b-[20px] border-t border-black/10 px-5 py-4 text-left text-sm transition-colors hover:bg-black/5 active:bg-black/10 @lg:px-6"
      trigger={
        <>
          <span>
            <span className="block font-semibold">{title}</span>
            <span className="mt-0.5 block text-[13px] text-(--text-secondary)">
              {summary.replace(reminderChannel, channel)}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-(--text-secondary)" />
        </>
      }
    >
      <fieldset className="grid gap-2 text-sm">
        <legend className="mb-2">Reminder channel</legend>
        {channels.map((choice) => (
          <label key={choice} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-neutral-300 px-3 hover:bg-neutral-50">
            <input type="radio" name="channel" value={choice} defaultChecked={choice === channel} className="size-5 accent-neutral-900" />
            {choice}
          </label>
        ))}
      </fieldset>
    </FormDialog>
  );
}

const dialogs = {
  invite: { title: 'Invite a Friend', label: 'Email', submit: 'Send Invite' },
  contact: { title: 'Contact the Host', label: 'Message', submit: 'Send Message' },
  report: { title: 'Report Event', label: 'Reason', submit: 'Submit Report' },
  cancel: { title: 'Cancel Registration?', label: '', submit: 'Cancel Registration' },
};

interface ActionDialogProps {
  kind: keyof typeof dialogs;
  className?: string;
  children: ReactNode;
}

export function ActionDialog({ kind, className, children }: ActionDialogProps) {
  const { title, label, submit } = dialogs[kind];
  const field = 'w-full rounded-lg border border-neutral-500 p-2.5 text-base';

  function save(data: FormData) {
    return kind === 'cancel'
      ? updateEvent({ kind })
      : updateEvent({ kind, value: String(data.get('value') ?? '') });
  }

  return (
    <FormDialog
      title={title}
      trigger={children}
      className={className}
      submit={submit}
      destructive={kind === 'cancel'}
      save={save}
    >
      {kind === 'cancel' ? (
        <DialogDescription>The host will be notified and your ticket will be canceled.</DialogDescription>
      ) : (
        <label className="grid gap-2 text-sm">
          {label}
          {kind === 'invite' ? (
            <input className={field} name="value" type="email" required />
          ) : (
            <textarea className={field} name="value" rows={4} required />
          )}
        </label>
      )}
    </FormDialog>
  );
}
