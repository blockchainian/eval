'use client';

import { Forward } from 'lucide-react';
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { contactHost, inviteFriend, submitReport } from './actions';

const linkStyle = 'min-h-11 text-sm font-medium text-[#676c72] hover:underline md:min-h-5';
const fieldStyle = 'mt-2 block min-h-11 w-full rounded-lg border border-neutral-500 p-2 text-base font-normal';

type MessageDialogProps = {
  title: string;
  trigger: ReactNode;
  children: ReactNode;
  submitLabel: string;
  send: (form: FormData) => Promise<{ error?: string }>;
};

function MessageDialog({ title, trigger, children, submitLabel, send }: MessageDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const form = new FormData(event.currentTarget);
    setError('');
    startTransition(async () => {
      const result = await send(form);
      if (result.error) {
        setError(result.error);
        return;
      }

      setOpen(false);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!pending) {
          setError('');
          setOpen(nextOpen);
        }
      }}
    >
      {trigger}
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          <label className="block text-sm font-medium">{children}</label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <div className="flex justify-end gap-2">
            <DialogClose disabled={pending} render={<Button variant="secondary" size="lg" />}>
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
    <MessageDialog
      title="Invite a Friend"
      trigger={
        <DialogTrigger className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-[#f0eff2] px-3 text-sm font-medium text-[#5c6168] hover:bg-neutral-200 md:h-[30px]">
          <Forward size={16} aria-hidden />
          Invite a Friend
        </DialogTrigger>
      }
      send={inviteFriend}
      submitLabel="Send Invite"
    >
      Email address
      <input type="email" name="email" autoComplete="email" className={fieldStyle} />
    </MessageDialog>
  );
}

export function ContactHost() {
  return (
    <MessageDialog
      title="Contact the Host"
      trigger={<DialogTrigger className={linkStyle}>Contact the Host</DialogTrigger>}
      send={contactHost}
      submitLabel="Send Message"
    >
      Message
      <textarea name="message" rows={4} className={fieldStyle} />
    </MessageDialog>
  );
}

export function ReportEvent() {
  return (
    <MessageDialog
      title="Report Event"
      trigger={<DialogTrigger className={linkStyle}>Report Event</DialogTrigger>}
      send={submitReport}
      submitLabel="Submit Report"
    >
      Reason
      <textarea name="reason" rows={4} className={fieldStyle} />
    </MessageDialog>
  );
}
