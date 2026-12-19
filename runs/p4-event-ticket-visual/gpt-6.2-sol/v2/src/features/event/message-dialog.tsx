'use client';

import { Share2 } from 'lucide-react';
import { useState, useTransition, type FormEvent } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { updateEvent } from '@/features/event/actions';

const messages = {
  invite: { title: 'Invite a Friend', label: 'Email', submit: 'Send Invite', success: 'Invitation sent.' },
  contact: { title: 'Contact the Host', label: 'Message', submit: 'Send Message', success: 'Message sent.' },
  report: { title: 'Report Event', label: 'Reason', submit: 'Submit Report', success: 'Report submitted.' },
} as const;

export function MessageDialog({ kind }: { kind: keyof typeof messages }) {
  const copy = messages[kind];
  const invite = kind === 'invite';
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function changeOpen(next: boolean) {
    if (!pending) {
      setOpen(next);
      if (next) {
        setError(null);
        setSent(false);
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('value') ?? '');

    startTransition(async () => {
      const result = await updateEvent({ kind, value });
      setError(result.error);
      setSent(result.error === null);
    });
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger className={invite
        ? buttonVariants({ variant: 'secondary', className: 'registration-action invite-trigger' })
        : 'community-action'}>
        {invite && <Share2 size={15} />} {copy.title}
      </DialogTrigger>
      <DialogContent className="form-dialog">
        <DialogTitle>{copy.title}</DialogTitle>
        {sent ? (
          <>
            <p role="status">{copy.success}</p>
            <div className="dialog-actions"><DialogClose className={buttonVariants()}>Done</DialogClose></div>
          </>
        ) : (
          <form noValidate onSubmit={submit}>
            <label>
              {copy.label}
              {invite
                ? <input type="email" name="value" autoComplete="off" required aria-invalid={!!error} aria-describedby={error ? `${kind}-error` : undefined} />
                : <textarea name="value" rows={4} required aria-invalid={!!error} aria-describedby={error ? `${kind}-error` : undefined} />}
            </label>
            {error && <p className="form-error" id={`${kind}-error`} role="alert">{error}</p>}
            <div className="dialog-actions">
              <DialogClose className={buttonVariants({ variant: 'ghost' })} disabled={pending}>Cancel</DialogClose>
              <Button type="submit" disabled={pending}>{copy.submit}</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
