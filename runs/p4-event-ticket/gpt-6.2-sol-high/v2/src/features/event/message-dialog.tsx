'use client';

import { Share2 } from 'lucide-react';
import { useActionState, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { DialogHeading } from '@/components/ui/dialog-heading';
import { contactHost, inviteFriend, submitReport } from '@/features/event/actions';
import { cn } from '@/utils/cn';

const messages = {
  invite: {
    title: 'Invite a Friend',
    description: 'Send an invitation by email.',
    field: 'email',
    label: 'Email address',
    placeholder: 'friend@example.com',
    submit: 'Send Invite',
    pending: 'Sending…',
    done: 'Invitation sent.',
    action: inviteFriend,
  },
  contact: {
    title: 'Contact the Host',
    description: 'Send the event hosts a private message.',
    field: 'message',
    label: 'Message',
    placeholder: 'Write your message',
    submit: 'Send Message',
    pending: 'Sending…',
    done: 'Message sent to the host.',
    action: contactHost,
  },
  report: {
    title: 'Report Event',
    description: 'Tell us why you’re reporting this event.',
    field: 'reason',
    label: 'Reason',
    placeholder: 'Describe the issue',
    submit: 'Submit Report',
    pending: 'Submitting…',
    done: 'Report submitted.',
    action: submitReport,
  },
} as const;

type MessageKind = keyof typeof messages;

function MessageForm({ kind }: { kind: MessageKind }) {
  const config = messages[kind];
  const [result, submit, pending] = useActionState(config.action, null);
  const [value, setValue] = useState('');
  const inputId = `event-${kind}-field`;
  const errorId = `event-${kind}-error`;
  const error = result && !result.ok ? result.error : undefined;

  if (result?.ok) {
    return (
      <div className="dialog-form">
        <p className="form-success" role="status">{config.done}</p>
        <DialogClose className={buttonVariants({ size: 'lg' })}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form action={submit} className="dialog-form">
      <label htmlFor={inputId}>{config.label}</label>
      {kind === 'invite' ? (
        <input
          id={inputId}
          name={config.field}
          type="email"
          autoComplete="email"
          placeholder={config.placeholder}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          required
        />
      ) : (
        <textarea
          id={inputId}
          name={config.field}
          placeholder={config.placeholder}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          rows={4}
          required
        />
      )}
      {error && <p id={errorId} className="form-error" role="alert">{error}</p>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? config.pending : config.submit}
      </Button>
    </form>
  );
}

export function MessageDialog({ kind }: { kind: MessageKind }) {
  const config = messages[kind];
  const invite = kind === 'invite';

  return (
    <Dialog>
      <DialogTrigger
        className={invite
          ? cn(buttonVariants({ variant: 'secondary' }), 'registration-control invite-control')
          : 'utility-link'}
      >
        {invite && <Share2 size={16} aria-hidden="true" />}
        {config.title}
      </DialogTrigger>
      <DialogContent>
        <DialogHeading title={config.title} description={config.description} />
        <MessageForm kind={kind} />
      </DialogContent>
    </Dialog>
  );
}
