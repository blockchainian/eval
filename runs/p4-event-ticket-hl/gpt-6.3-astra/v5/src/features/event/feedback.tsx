'use client';

import { type FormEvent, type ReactNode, useState, useTransition } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { contactHost, inviteFriend, reportEvent } from './actions';

const sidebarTrigger =
  'text-sm font-medium text-[#686d72] hover:text-[var(--text-primary)] max-md:min-h-11';
const fieldStyle = 'w-full rounded-lg border border-neutral-400 p-3 text-base font-normal';

interface FeedbackDialogProps {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
  submitLabel: string;
  submitFeedback: (form: FormData) => Promise<{ error?: string }>;
}

function FeedbackDialog({
  trigger,
  title,
  children,
  submitLabel,
  submitFeedback,
}: FeedbackDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(undefined);

    startTransition(async () => {
      try {
        const result = await submitFeedback(form);
        if (result.error) {
          setError(result.error);
          return;
        }

        setOpen(false);
      } catch {
        setError('Unable to submit. Please try again.');
      }
    });
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!pending) {
      setError(undefined);
      setOpen(nextOpen);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger}
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{title}</DialogTitle>

        <form noValidate onSubmit={handleSubmit} className="mt-4 grid gap-4">
          <label className="grid gap-2 text-sm font-medium">{children}</label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose
              disabled={pending}
              className={buttonVariants({ variant: 'ghost', size: 'lg' })}
            >
              Cancel
            </DialogClose>
            <Button type="submit" size="lg" disabled={pending}>{submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InviteFriend() {
  return (
    <FeedbackDialog
      trigger={
        <DialogTrigger className="event-action ml-auto">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden>
            <path d="M1 14Q2 6 9 5V1L15 7L9 13V9Q5 9 1 14Z" />
          </svg>
          Invite a Friend
        </DialogTrigger>
      }
      title="Invite a Friend"
      submitLabel="Send Invite"
      submitFeedback={(form) => inviteFriend(String(form.get('email') ?? ''))}
    >
      Email
      <input className={fieldStyle} type="email" name="email" required />
    </FeedbackDialog>
  );
}

export function ContactHost() {
  return (
    <FeedbackDialog
      trigger={<DialogTrigger className={sidebarTrigger}>Contact the Host</DialogTrigger>}
      title="Contact the Host"
      submitLabel="Send Message"
      submitFeedback={(form) => contactHost(String(form.get('message') ?? ''))}
    >
      Message
      <textarea className={fieldStyle} name="message" rows={4} required />
    </FeedbackDialog>
  );
}

export function ReportEvent() {
  return (
    <FeedbackDialog
      trigger={<DialogTrigger className={sidebarTrigger}>Report Event</DialogTrigger>}
      title="Report Event"
      submitLabel="Submit Report"
      submitFeedback={(form) => reportEvent(String(form.get('reason') ?? ''))}
    >
      Reason
      <textarea className={fieldStyle} name="reason" rows={4} required />
    </FeedbackDialog>
  );
}
