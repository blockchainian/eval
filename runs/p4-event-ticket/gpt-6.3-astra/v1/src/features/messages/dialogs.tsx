'use client';

import { Share } from 'lucide-react';
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { contactHost, inviteFriend, submitReport } from './actions';

const utilityLink = 'flex min-h-11 items-center text-sm text-(--text-secondary) transition-colors hover:text-black active:text-black md:min-h-7';
const fieldStyle = 'mt-2 block min-h-11 w-full rounded-lg border border-neutral-400 px-3 py-2 text-base font-normal md:text-sm';

interface MessageDialogProps {
  title: string;
  triggerClassName: string;
  icon?: ReactNode;
  children: ReactNode;
  submitLabel: string;
  submit: (form: FormData) => Promise<string | null>;
}

function MessageDialog({
  title, triggerClassName, icon, children, submitLabel, submit,
}: MessageDialogProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      const failure = await submit(form).catch(() => 'Unable to connect. Please try again.');
      if (failure) {
        setError(failure);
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
          setError(null);
          setOpen(nextOpen);
        }
      }}
    >
      <DialogTrigger className={triggerClassName}>
        {icon}
        {title}
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{title}</DialogTitle>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          <fieldset disabled={pending} className="text-sm font-medium">
            {children}
          </fieldset>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <div className="flex justify-end gap-2">
            <DialogClose
              disabled={pending}
              className={buttonVariants({ variant: 'ghost', className: 'max-md:h-11' })}
            >
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending} className="max-md:h-11">
              {submitLabel}
            </Button>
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
      icon={<Share aria-hidden size={16} />}
      triggerClassName={buttonVariants({ variant: 'secondary', className: 'max-md:h-11 max-md:w-full' })}
      submitLabel="Send Invite"
      submit={inviteFriend}
    >
      <label>
        Email
        <input className={fieldStyle} type="email" name="email" required />
      </label>
    </MessageDialog>
  );
}

export function ContactHost() {
  return (
    <MessageDialog
      title="Contact the Host"
      triggerClassName={utilityLink}
      submitLabel="Send Message"
      submit={contactHost}
    >
      <label>
        Message
        <textarea className={fieldStyle} rows={4} name="message" required />
      </label>
    </MessageDialog>
  );
}

export function ReportEvent() {
  return (
    <MessageDialog
      title="Report Event"
      triggerClassName={utilityLink}
      submitLabel="Submit Report"
      submit={submitReport}
    >
      <label>
        Reason
        <textarea className={fieldStyle} rows={4} name="reason" required />
      </label>
    </MessageDialog>
  );
}
