'use client';

import { Share2 } from 'lucide-react';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { updateEvent, type MutationResult } from '@/features/event/actions';
import { fieldClass, MutationDialog, MutationError } from '@/features/event/mutation-dialog';

const messages = {
  invite: {
    title: 'Invite a Friend',
    label: 'Email',
    description: 'Send a friend an invitation to this event.',
    submit: 'Send Invite',
    success: 'Invitation sent.',
  },
  contact: {
    title: 'Contact the Host',
    label: 'Message',
    submit: 'Send Message',
    success: 'Message sent.',
  },
  report: {
    title: 'Report Event',
    label: 'Reason',
    submit: 'Submit Report',
    success: 'Report submitted.',
  },
} as const;

type MessageKind = keyof typeof messages;

function MessageForm({ kind }: { kind: MessageKind }) {
  const id = useId();
  const { label, submit, success } = messages[kind];
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<MutationResult>();
  const invalid = result?.ok === false && result.field === 'value';
  const fieldProps = {
    id,
    name: 'value',
    required: true,
    className: fieldClass,
    'aria-invalid': invalid,
    'aria-describedby': invalid ? `${id}-error` : undefined,
  };

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('value') ?? '');

    startTransition(async () => {
      setResult(await updateEvent({ kind, value }));
    });
  }

  if (result?.ok) {
    return <p role="status" className="text-sm text-neutral-700">{success}</p>;
  }

  return (
    <form noValidate onSubmit={send}>
      <label htmlFor={id} className="mb-2 block text-sm font-medium">{label}</label>
      {kind === 'invite' ? (
        <input {...fieldProps} type="email" autoComplete="email" />
      ) : (
        <textarea {...fieldProps} rows={4} />
      )}
      {result && <MutationError error={result.error} id={`${id}-error`} />}
      <div className="mt-4 flex justify-end">
        <Button type="submit" size="lg" disabled={pending}>{submit}</Button>
      </div>
    </form>
  );
}

function MessageDialog({ kind }: { kind: MessageKind }) {
  const message = messages[kind];
  const invite = kind === 'invite';

  return (
    <Dialog>
      <DialogTrigger
        render={invite
          ? <Button variant="secondary" className="action-control" />
          : <button type="button" className="utility-link" />}
      >
        {invite && <Share2 size={16} aria-hidden />}
        {message.title}
      </DialogTrigger>
      <MutationDialog title={message.title} description={'description' in message ? message.description : undefined}>
        <MessageForm kind={kind} />
      </MutationDialog>
    </Dialog>
  );
}

export function InviteDialog() {
  return <MessageDialog kind="invite" />;
}

export function ContactDialog() {
  return <MessageDialog kind="contact" />;
}

export function ReportDialog() {
  return <MessageDialog kind="report" />;
}
