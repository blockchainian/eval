'use client';

import { useState, useTransition, type FormEvent, type ReactElement } from 'react';
import { Share } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  CloseDialogButton, Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { contactHost, sendInvitation, submitReport } from './event-actions';

const fieldClass = 'min-h-11 w-full rounded-lg border border-neutral-400 px-3 py-2 text-sm';

interface MessageDialogProps {
  trigger: ReactElement;
  title: string;
  label: string;
  field: 'email' | 'message' | 'reason';
  submitLabel: string;
  successMessage: string;
  send: (text: string) => Promise<{ ok: true } | { ok: false; error: string }>;
}

function MessageDialog({
  trigger, title, label, field, submitLabel, successMessage, send,
}: MessageDialogProps) {
  const [feedback, setFeedback] = useState<{ error?: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get(field) ?? '');

    startTransition(async () => {
      const result = await send(text);
      setFeedback(result.ok ? {} : { error: result.error });
    });
  }

  const sent = feedback && !feedback.error;

  return (
    <Dialog onOpenChange={(open) => { if (open) { setFeedback(null); } }}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogTitle className="pr-10">{title}</DialogTitle>
        <CloseDialogButton />
        {sent ? (
          <p className="mt-4 text-sm" role="status">{successMessage}</p>
        ) : (
          <form noValidate onSubmit={submit} className="mt-4 grid gap-3">
            <label className="grid gap-1.5 text-sm font-medium">
              {label}
              {field === 'email' ? (
                <input name={field} type="email" autoComplete="email" className={fieldClass} />
              ) : (
                <textarea name={field} rows={4} className={fieldClass} />
              )}
            </label>
            {feedback?.error && <p role="alert" className="text-sm text-red-700">{feedback.error}</p>}
            <Button type="submit" size="lg" disabled={pending}>{submitLabel}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function InviteFriendDialog() {
  return (
    <MessageDialog
      trigger={<Button variant="secondary" className="max-md:h-11"><Share size={16} /> Invite a Friend</Button>}
      title="Invite a Friend"
      label="Email"
      field="email"
      submitLabel="Send Invite"
      successMessage="Invitation sent."
      send={sendInvitation}
    />
  );
}

const utilityClass = 'inline-flex min-h-11 items-center rounded text-sm text-[var(--text-secondary)] hover:underline';

export function ContactHostDialog() {
  return (
    <MessageDialog
      trigger={<button type="button" className={utilityClass}>Contact the Host</button>}
      title="Contact the Host"
      label="Message"
      field="message"
      submitLabel="Send Message"
      successMessage="Message sent."
      send={contactHost}
    />
  );
}

export function ReportEventDialog() {
  return (
    <MessageDialog
      trigger={<button type="button" className={utilityClass}>Report Event</button>}
      title="Report Event"
      label="Reason"
      field="reason"
      submitLabel="Submit Report"
      successMessage="Report submitted."
      send={submitReport}
    />
  );
}

export function AppleWalletDialog() {
  return (
    <Dialog>
      <DialogTrigger
        aria-label="Apple Wallet"
        className="grid size-9 place-items-center rounded-lg bg-neutral-200/75 transition-colors hover:bg-neutral-200 max-md:size-11"
      >
        {/* The supplied Wallet mark is a vector. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/apple-wallet.svg" alt="" width={20} height={20} />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Apple Wallet</DialogTitle>
        <CloseDialogButton />
        <DialogDescription className="mt-3">
          A Wallet pass is unavailable for this event. Use your Ticket QR Code to check in.
        </DialogDescription>
      </DialogContent>
    </Dialog>
  );
}
