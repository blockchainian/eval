'use client';

import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { sendMessage } from './actions';
import styles from './message-dialog.module.css';

const forms = {
  invite: { title: 'Invite a Friend', label: 'Email', field: 'email', submit: 'Send Invite' },
  contact: { title: 'Contact the Host', label: 'Message', field: 'message', submit: 'Send Message' },
  report: { title: 'Report Event', label: 'Reason', field: 'reason', submit: 'Submit Report' },
};

type MessageDialogProps = {
  kind: keyof typeof forms;
  children: ReactNode;
  className?: string;
};

export function MessageDialog({ kind, children, className }: MessageDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const form = forms[kind];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get(form.field);
    if (pending || typeof value !== 'string') {
      return;
    }

    setError(undefined);
    startTransition(async () => {
      try {
        const result = await sendMessage(kind, value.trim());
        if (result.error) {
          setError(result.error);
          return;
        }

        setOpen(false);
      } catch {
        setError('Could not send. Please try again.');
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        setError(undefined);
      }}
    >
      <DialogTrigger className={className} disabled={pending}>{children}</DialogTrigger>
      <DialogContent className={styles.panel}>
        <DialogTitle className="text-xl">{form.title}</DialogTitle>
        <form onSubmit={submit} className={styles.form}>
          <label>
            {form.label}
            {kind === 'invite' ? (
              <input type="email" name={form.field} autoComplete="off" required readOnly={pending} />
            ) : (
              <textarea name={form.field} rows={4} required readOnly={pending} />
            )}
          </label>
          {error && <p role="alert">{error}</p>}
          <div className={styles.buttons}>
            <DialogClose className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              Cancel
            </DialogClose>
            <Button type="submit" size="lg" disabled={pending}>
              {pending ? 'Sending…' : form.submit}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
