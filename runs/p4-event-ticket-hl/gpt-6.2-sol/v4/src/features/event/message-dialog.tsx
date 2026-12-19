'use client';

import { useId, useState, useTransition } from 'react';
import { Forward } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { contactHost, sendInvite, submitReport } from './actions';

const forms = {
  invite: { title: 'Invite a Friend', label: 'Email', submit: 'Send Invite', success: 'Invitation sent.', action: sendInvite },
  contact: { title: 'Contact the Host', label: 'Message', submit: 'Send Message', success: 'Message sent.', action: contactHost },
  report: { title: 'Report Event', label: 'Reason', submit: 'Submit Report', success: 'Report submitted.', action: submitReport },
} as const;

export function MessageDialog({ kind }: { kind: keyof typeof forms }) {
  const { title, label, submit, success, action } = forms[kind];
  const id = useId();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (next) {
        setSent(false);
        setError(null);
      }
      setOpen(next);
    }}>
      <DialogTrigger className={kind === 'invite' ? buttonVariants({ variant: 'secondary', size: 'sm', className: 'event-control invite' }) : 'sidebar-link'}>
        {kind === 'invite' && <Forward size={15} aria-hidden="true" />}
        {title}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        {sent ? (
          <>
            <p role="status" className="my-4">{success}</p>
            <DialogClose className={buttonVariants({ size: 'lg' })}>Done</DialogClose>
          </>
        ) : (
          <form className="dialog-form" noValidate onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get('value');
            setError(null);
            startTransition(async () => {
              const result = await action(value);
              setError(result.error);
              setSent(!result.error);
            });
          }}>
            <label htmlFor={id}>{label}</label>
            {kind === 'invite' ? (
              <input id={id} name="value" type="email" autoComplete="email" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
            ) : (
              <textarea id={id} name="value" rows={4} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />
            )}
            {error && <p role="alert" id={`${id}-error`}>{error}</p>}
            <div className="dialog-actions">
              <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Close</DialogClose>
              <Button type="submit" size="lg" disabled={pending}>{submit}</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
