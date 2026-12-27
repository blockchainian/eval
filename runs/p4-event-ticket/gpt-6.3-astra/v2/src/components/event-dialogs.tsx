'use client';

import { Forward, X } from 'lucide-react';
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { contactHost, inviteFriend, submitReport } from '@/lib/api/event-actions';

type EventTriggerProps = {
  children: ReactNode;
  className?: string;
};

export function InviteFriendDialog() {
  return (
    <Dialog>
      <DialogTrigger className="ml-auto inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-[#f0eff2] px-3 text-sm font-medium text-[#606568] hover:bg-black/10 md:h-[30px]">
        <Forward size={14} />
        Invite a Friend
      </DialogTrigger>

      <DialogContent>
        <EventMessageForm
          title="Invite a Friend"
          fieldLabel="Email address"
          submitLabel="Send Invitation"
          successMessage="Invitation sent."
          submitMessage={inviteFriend}
        >
          <input name="message" type="email" autoComplete="email" className={fieldStyles} />
        </EventMessageForm>
      </DialogContent>
    </Dialog>
  );
}

export function ContactHostDialog({ children, className }: EventTriggerProps) {
  return (
    <Dialog>
      <DialogTrigger className={className}>{children}</DialogTrigger>
      <DialogContent>
        <EventMessageForm
          title="Contact the Host"
          fieldLabel="Message"
          submitLabel="Send Message"
          successMessage="Message sent."
          submitMessage={contactHost}
        >
          <textarea name="message" rows={4} className={fieldStyles} />
        </EventMessageForm>
      </DialogContent>
    </Dialog>
  );
}

export function ReportEventDialog({ children, className }: EventTriggerProps) {
  return (
    <Dialog>
      <DialogTrigger className={className}>{children}</DialogTrigger>
      <DialogContent>
        <EventMessageForm
          title="Report Event"
          fieldLabel="Reason"
          submitLabel="Submit Report"
          successMessage="Report submitted."
          submitMessage={submitReport}
        >
          <textarea name="message" rows={4} className={fieldStyles} />
        </EventMessageForm>
      </DialogContent>
    </Dialog>
  );
}

const fieldStyles = 'mt-2 block min-h-11 w-full rounded-lg border border-neutral-400 p-2 text-base font-normal';

type EventMessageFormProps = {
  title: string;
  fieldLabel: string;
  submitLabel: string;
  successMessage: string;
  submitMessage: (message: string) => Promise<{ error?: string }>;
  children: ReactNode;
};

function EventMessageForm({
  title,
  fieldLabel,
  submitLabel,
  successMessage,
  submitMessage,
  children,
}: EventMessageFormProps) {
  const [isSending, startSending] = useTransition();
  const [submission, setSubmission] = useState<{ error?: string }>();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const message = String(form.get('message') ?? '');
    startSending(async () => {
      const result = await submitMessage(message);
      setSubmission(result);
    });
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <DialogTitle>{title}</DialogTitle>
        <DialogClose aria-label="Close" className="-my-2 -mr-2 grid size-11 place-items-center">
          <X size={18} />
        </DialogClose>
      </div>

      {submission && !submission.error ? (
        <>
          <p role="status" className="mb-5 text-sm">{successMessage}</p>
          <DialogClose render={<Button size="lg" className="w-full" />}>Done</DialogClose>
        </>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-sm font-medium">
            {fieldLabel}
            {children}
          </label>
          {submission?.error && (
            <p role="alert" className="text-sm text-red-700">{submission.error}</p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={isSending}>
            {submitLabel}
          </Button>
        </form>
      )}
    </>
  );
}
