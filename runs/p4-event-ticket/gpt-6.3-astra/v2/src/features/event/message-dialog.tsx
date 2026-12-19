'use client';

import { useState, useTransition } from 'react';
import { Share } from 'lucide-react';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Popup } from './popup';
import { updateEvent } from './actions';

const forms = {
  invite: ['Invite a Friend', 'Email address', 'Send Invite', 'Invitation sent.'],
  contact: ['Contact the Host', 'Message', 'Send Message', 'Message sent.'],
  report: ['Report Event', 'Reason', 'Submit Report', 'Report submitted.'],
};

type Kind = keyof typeof forms;

export function MessageDialog({ kind }: { kind: Kind }) {
  const [title, label, submit, success] = forms[kind];
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const invite = kind === 'invite';

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          setSent(false);
          setError(undefined);
        }
      }}
    >
      <DialogTrigger disabled={pending} className={invite ? 'control ml-auto' : 'utility'}>
        {invite && <Share size={17} />}
        {title}
      </DialogTrigger>
      <Popup title={title}>
        {sent ? (
          <p role="status">{success}</p>
        ) : (
          <form
            className="grid gap-4"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const value = String(new FormData(event.currentTarget).get('value') ?? '');

              start(async () => {
                const result = await updateEvent({ kind, value });
                setError(result.error);
                setSent(!result.error);
              });
            }}
          >
            <label className="grid gap-2">
              {label}
              {invite ? (
                <input name="value" type="email" required />
              ) : (
                <textarea name="value" rows={4} required />
              )}
            </label>
            {error && <p role="alert">{error}</p>}
            <Button type="submit" disabled={pending}>
              {submit}
            </Button>
          </form>
        )}
      </Popup>
    </Dialog>
  );
}
