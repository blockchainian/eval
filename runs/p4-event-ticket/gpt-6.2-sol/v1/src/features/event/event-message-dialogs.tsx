'use client';

import { Share2 } from 'lucide-react';
import { type ReactNode, useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { contactHost, type EventActionState, inviteFriend, submitReport } from '@/features/event/event-actions';

const fieldClass = 'min-h-11 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm';

export function InviteFriendDialog({ slug }: { slug: string }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="secondary" className="min-h-11 px-2.5 max-md:grow md:min-h-9" />}>
        <Share2 size={15} aria-hidden="true" /> Invite a Friend
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Invite a Friend</DialogTitle>
        <MessageForm action={inviteFriend.bind(null, slug)} submitLabel="Send Invite" successMessage="Invitation sent.">
          <label className="grid gap-1.5 text-sm font-medium">
            Email
            <input type="email" name="email" autoComplete="email" required className={fieldClass} />
          </label>
        </MessageForm>
      </DialogContent>
    </Dialog>
  );
}

export function ContactHostDialog({ slug }: { slug: string }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="ghost" className="min-h-11 px-2 text-xs md:min-h-9" />}>
        Contact the Host
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Contact the Host</DialogTitle>
        <MessageForm action={contactHost.bind(null, slug)} submitLabel="Send Message" successMessage="Message sent.">
          <label className="grid gap-1.5 text-sm font-medium">
            Message
            <textarea name="message" required rows={4} className={fieldClass} />
          </label>
        </MessageForm>
      </DialogContent>
    </Dialog>
  );
}

export function ReportEventDialog({ slug }: { slug: string }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="ghost" className="min-h-11 px-2 text-xs md:min-h-9" />}>
        Report Event
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Report Event</DialogTitle>
        <MessageForm action={submitReport.bind(null, slug)} submitLabel="Submit Report" successMessage="Report submitted.">
          <label className="grid gap-1.5 text-sm font-medium">
            Reason
            <textarea name="reason" required rows={4} className={fieldClass} />
          </label>
        </MessageForm>
      </DialogContent>
    </Dialog>
  );
}

function MessageForm({ action, submitLabel, successMessage, children }: {
  action: (previous: EventActionState, form: FormData) => Promise<EventActionState>;
  submitLabel: string;
  successMessage: string;
  children: ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, {});

  if (state.success) {
    return (
      <div className="mt-4 grid gap-4">
        <p role="status" className="text-sm">{successMessage}</p>
        <DialogClose render={<Button size="lg" className="justify-self-end" />}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form action={submit} noValidate className="mt-4 grid gap-4">
      {children}
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <DialogClose render={<Button size="lg" variant="ghost" />}>Close</DialogClose>
        <Button size="lg" type="submit" disabled={pending}>{submitLabel}</Button>
      </div>
    </form>
  );
}
