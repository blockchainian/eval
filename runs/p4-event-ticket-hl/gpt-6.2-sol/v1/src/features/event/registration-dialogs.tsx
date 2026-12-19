'use client';

import { ChevronRight, Forward } from 'lucide-react';
import { useOptimistic, useState, useTransition, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { contactHost, inviteFriend, setRegistration, setReminder, submitReport } from './actions';
import './dialogs.css';

type MutationResult = { ok: true } | { ok: false; error: string };
type DialogMutationProps = {
  className?: string;
  trigger: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
  submitLabel: string;
  destructive?: boolean;
  successMessage?: string;
  submit: (data: FormData) => Promise<MutationResult>;
};

function MutationDialog({
  className,
  trigger,
  title,
  description,
  children,
  submitLabel,
  destructive,
  successMessage,
  submit,
}: Readonly<DialogMutationProps>) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, startTransition] = useTransition();

  function changeOpen(nextOpen: boolean) {
    if (pending) {
      return;
    }

    setError('');
    setNotice('');
    setOpen(nextOpen);
  }

  function save(data: FormData) {
    setError('');
    startTransition(async () => {
      try {
        const result = await submit(data);
        if (result.ok) {
          setNotice(successMessage ?? '');
          setOpen(false);
        } else {
          setError(result.error);
        }
      } catch {
        setError('Something went wrong. Please try again.');
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger className={className}>{trigger}</DialogTrigger>
      {successMessage && <span role="status" className="event-dialog-notice">{notice}</span>}
      <DialogContent className="event-dialog">
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!pending) {
            save(new FormData(event.currentTarget));
          }
        }}>
          {children}
          {error && <p className="event-dialog-error" role="alert">{error}</p>}
          <div className="event-dialog-actions">
            <DialogClose render={<Button variant="secondary" size="lg" disabled={pending} />}>
              {destructive ? 'Keep Registration' : 'Cancel'}
            </DialogClose>
            <Button type="submit" size="lg" variant={destructive ? 'destructive' : 'default'} disabled={pending}>
              {pending ? 'Saving…' : submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const reminderChannels = ['Email', 'SMS', 'None'] as const;

export function ReminderDialog({
  className,
  readiness,
}: Readonly<{
  readiness: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>;
  className?: string;
}>) {
  const [channel, selectChannel] = useOptimistic(readiness.reminderChannel);

  async function save(data: FormData) {
    const selected = reminderChannels.find((option) => option === data.get('channel'));
    if (!selected) {
      return { ok: false as const, error: 'Select a reminder channel.' };
    }

    selectChannel(selected);
    return setReminder(selected);
  }

  function renderSummary(selected: ReminderChannel) {
    if (selected === readiness.reminderChannel) {
      return readiness.summary;
    }

    return readiness.summary.replace(/[^:]+$/, ` ${selected}`);
  }

  return (
    <MutationDialog
      className={className}
      trigger={
        <>
          <span>
            <strong>{readiness.title}</strong>
            <span>{renderSummary(channel)}</span>
          </span>
          <ChevronRight aria-hidden size={16} />
        </>
      }
      title={readiness.title}
      submitLabel="Save Reminder"
      submit={save}
    >
      <label>
        Reminder channel
        <select name="channel" defaultValue={channel}>
          {reminderChannels.map((option) => <option key={option}>{option}</option>)}
        </select>
      </label>
    </MutationDialog>
  );
}

export function CancelRegistrationDialog({ className }: Readonly<{ className?: string }>) {
  return (
    <MutationDialog
      className={className}
      trigger="canceling your registration"
      title="Cancel registration?"
      description="Your ticket will be canceled and the host will be notified."
      submitLabel="Cancel Registration"
      destructive
      submit={() => setRegistration('cancelled')}
    />
  );
}

export function RestoreRegistrationButton({ className }: Readonly<{ className?: string }>) {
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function register() {
    setError('');
    startTransition(async () => {
      try {
        const result = await setRegistration('going');
        if (!result.ok) {
          setError(result.error);
        }
      } catch {
        setError('Something went wrong. Please try again.');
      }
    });
  }

  return (
    <>
      <Button className={className} size="lg" disabled={pending} onClick={register}>
        {pending ? 'Registering…' : 'Register Again'}
      </Button>
      {error && <p className="event-dialog-error" role="alert">{error}</p>}
    </>
  );
}

const messageDialogs = {
  invite: {
    title: 'Invite a Friend',
    fieldLabel: 'Email address',
    submitLabel: 'Send Invitation',
    successMessage: 'Invitation sent.',
    submit: inviteFriend,
  },
  contact: {
    title: 'Contact the Host',
    fieldLabel: 'Your message',
    submitLabel: 'Send Message',
    successMessage: 'Your message was sent.',
    submit: contactHost,
  },
  report: {
    title: 'Report Event',
    fieldLabel: 'Reason for reporting',
    submitLabel: 'Submit Report',
    successMessage: 'Your report was submitted.',
    submit: submitReport,
  },
};

export function EventMessageDialog({
  className,
  kind,
}: Readonly<{ kind: keyof typeof messageDialogs; className?: string }>) {
  const { title, fieldLabel, submitLabel, successMessage, submit } = messageDialogs[kind];

  return (
    <MutationDialog
      className={className}
      trigger={<>{kind === 'invite' && <Forward aria-hidden size={15} />}{title}</>}
      title={title}
      submitLabel={submitLabel}
      successMessage={successMessage}
      submit={(data) => submit(String(data.get('message') ?? ''))}
    >
      <label>
        {fieldLabel}
        {kind === 'invite'
          ? <input name="message" type="email" autoComplete="email" required />
          : <textarea name="message" rows={4} required />}
      </label>
    </MutationDialog>
  );
}
