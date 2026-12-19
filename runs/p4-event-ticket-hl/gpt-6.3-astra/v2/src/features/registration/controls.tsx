'use client';

import { ChevronRight, Forward, UserCheck, UserPlus } from 'lucide-react';
import { useOptimistic, useState, useTransition, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness } from '@/types/event';
import {
  contactHost, inviteFriend, setRegistration, setReminder, setSubscription, submitReport,
} from './actions';
import styles from './controls.module.css';

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const [active, setActive] = useOptimistic(subscribed);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const Icon = active ? UserCheck : UserPlus;

  function toggle() {
    startTransition(async () => {
      setActive(!active);
      setError(await setSubscription(!active));
    });
  }

  return (
    <div className="relative">
      <button
        className={styles.subscribe}
        aria-label="Subscribe"
        title={active ? 'Unsubscribe' : 'Subscribe'}
        aria-pressed={active}
        disabled={pending}
        onClick={toggle}
      >
        <Icon size={16} />
      </button>
      {error && <p role="alert" className="absolute right-0 w-48 rounded bg-white p-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}

interface FormDialogProps {
  title: string;
  trigger?: ReactNode;
  className?: string;
  children: ReactNode;
  submit: string;
  destructive?: boolean;
  save: (value: string) => Promise<string | null>;
}

function FormDialog({
  title, trigger, className, children, submit, destructive, save,
}: FormDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(data: FormData) {
    startTransition(async () => {
      const message = await save(String(data.get('value') ?? ''));
      setError(message);
      if (!message) {
        setOpen(false);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      setError(null);
      setOpen(next);
    }}>
      <DialogTrigger className={className ?? styles.link} disabled={pending}>
        {trigger ?? title}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <form className="mt-4 grid gap-4 text-sm" noValidate onSubmit={(event) => {
          event.preventDefault();
          handleSubmit(new FormData(event.currentTarget));
        }}>
          {children}
          {error && <p role="alert" className="text-red-800">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose render={<Button type="button" variant="secondary" size="lg" />}>
              {destructive ? 'Keep Registration' : 'Cancel'}
            </DialogClose>
            <Button type="submit" variant={destructive ? 'destructive' : 'default'} size="lg" disabled={pending}>
              {submit}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [channel, setChannel] = useOptimistic<string>(readiness.reminderChannel);

  return (
    <FormDialog
      title={readiness.title}
      className={styles.reminder}
      trigger={
        <>
          <span>
            <strong className="block text-base font-semibold">{readiness.title}</strong>
            <span>{readiness.summary.replace(readiness.reminderChannel, channel)}</span>
          </span>
          <ChevronRight size={16} />
        </>
      }
      submit="Save"
      save={(value) => {
        setChannel(value);
        return setReminder(value);
      }}
    >
      <label>
        Reminder
        <select className={styles.field} name="value" defaultValue={channel}>
          <option>Email</option>
          <option>SMS</option>
          <option>None</option>
        </select>
      </label>
    </FormDialog>
  );
}

export function Invite() {
  return (
    <FormDialog
      className="tool"
      title="Invite a Friend"
      trigger={<><Forward size={16} /> Invite a Friend</>}
      submit="Send Invite"
      save={inviteFriend}
    >
      <label>Email<input className={styles.field} type="email" name="value" /></label>
    </FormDialog>
  );
}

export function Contact() {
  return (
    <FormDialog title="Contact the Host" submit="Send Message" save={contactHost}>
      <label>Message<textarea className={styles.field} name="value" rows={4} /></label>
    </FormDialog>
  );
}

export function Report() {
  return (
    <FormDialog title="Report Event" submit="Submit Report" save={submitReport}>
      <label>Reason<textarea className={styles.field} name="value" rows={4} /></label>
    </FormDialog>
  );
}

export function Cancel() {
  return (
    <FormDialog
      className={styles.cancel}
      title="Cancel registration?"
      trigger="canceling your registration"
      submit="Cancel Registration"
      destructive
      save={() => setRegistration('cancelled')}
    >
      <DialogDescription>Your ticket will no longer be valid.</DialogDescription>
    </FormDialog>
  );
}

export function Restore() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Button size="lg" disabled={pending} onClick={() => {
        startTransition(async () => {
          setError(await setRegistration('going'));
        });
      }}>
        Register Again
      </Button>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </>
  );
}
