'use client';

import { Share2 } from 'lucide-react';
import { useState, useTransition, type FormEvent } from 'react';
import { DialogClose } from '@/components/ui/dialog';
import { updateEvent } from './actions';
import { Modal } from './modal';

const dialogs = {
  invite: {
    title: 'Invite a Friend',
    description: 'Send your friend an invitation by email.',
    field: 'Email address',
    submit: 'Send Invite',
    success: 'Invitation sent.',
  },
  contact: {
    title: 'Contact the Host',
    description: 'Send a message to the event hosts.',
    field: 'Message',
    submit: 'Send Message',
    success: 'Message sent.',
  },
  report: {
    title: 'Report Event',
    description: 'Tell us why you’re reporting this event.',
    field: 'Reason',
    submit: 'Submit Report',
    success: 'Report submitted.',
  },
} as const;

export function MessageDialog({ kind }: { kind: keyof typeof dialogs }) {
  const labels = dialogs[kind];
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('value') ?? '');
    const input = kind === 'invite' ? { kind, email: value }
      : kind === 'contact' ? { kind, message: value } : { kind, reason: value };

    setError('');
    startTransition(async () => {
      const result = await updateEvent(input);
      if (result.error) {
        setError(result.error);
      } else {
        setSent(true);
      }
    });
  }

  return (
    <Modal
      title={labels.title}
      description={sent ? undefined : labels.description}
      trigger={
        <button type="button" className={kind === 'invite' ? 'event-button invite-button' : 'utility-link'}>
          {kind === 'invite' && <Share2 size={16} aria-hidden="true" />}
          {labels.title}
        </button>
      }
      onOpenChange={(open) => {
        if (open) {
          setError('');
          setSent(false);
        }
      }}
    >
      {sent ? (
        <>
          <p className="modal-feedback" role="status">{labels.success}</p>
          <div className="modal-actions">
            <DialogClose className="event-button primary-button">Done</DialogClose>
          </div>
        </>
      ) : (
        <form className="modal-form" onSubmit={submit}>
          <label>
            <span>{labels.field}</span>
            {kind === 'invite'
              ? <input name="value" type="email" autoComplete="email" placeholder="friend@example.com" required />
              : <textarea name="value" rows={4} required />}
          </label>
          {error && <p className="action-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <DialogClose className="event-button" disabled={pending}>Close</DialogClose>
            <button className="event-button primary-button" type="submit" disabled={pending}>
              {pending ? 'Sending…' : labels.submit}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
