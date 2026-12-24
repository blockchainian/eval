'use client';

import { Forward } from 'lucide-react';
import { useActionState, useId, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/utils/cn';
import { contactHost, inviteFriend, reportEvent } from './actions';

const textTriggerClassName =
  'inline-flex min-h-5 w-fit items-center rounded-sm text-sm text-(--text-secondary) hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 max-md:min-h-11';

const fieldClassName =
  'w-full rounded-lg border border-neutral-500 bg-white px-3 py-2 text-base text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-700 aria-invalid:border-red-700';

type EventDialogProps = { slug: string };

export function InviteFriendDialog({ slug }: EventDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        className={cn(
          buttonVariants({ size: 'sm', variant: 'secondary' }),
          'h-[30px] gap-1.5 rounded-lg bg-(--surface-control) px-3 text-sm text-(--text-secondary) focus-visible:ring-neutral-700 max-md:h-11',
        )}
      >
        <Forward size={15} aria-hidden="true" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogTitle>Invite a Friend</DialogTitle>
        <InviteFriendForm slug={slug} />
      </DialogContent>
    </Dialog>
  );
}

function InviteFriendForm({ slug }: EventDialogProps) {
  const [state, submitInvite, isPending] = useActionState(inviteFriend.bind(null, slug), {});
  const [email, setEmail] = useState('');
  const emailId = useId();
  const errorId = `${emailId}-error`;

  return (
    <form action={submitInvite} className="mt-4 space-y-3" noValidate>
      <label className="block text-sm font-medium" htmlFor={emailId}>
        Email
      </label>
      <input
        aria-describedby={state.error ? errorId : undefined}
        aria-invalid={Boolean(state.error)}
        autoComplete="email"
        className={fieldClassName}
        id={emailId}
        name="email"
        onChange={(event) => setEmail(event.target.value)}
        readOnly={isPending || Boolean(state.success)}
        type="email"
        value={email}
      />
      <SubmissionFeedback errorId={errorId} error={state.error} success={state.success} />
      <SubmissionButtons
        label="Send Invite"
        pending={isPending}
        succeeded={Boolean(state.success)}
      />
    </form>
  );
}

export function ContactHostDialog({ slug }: EventDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className={textTriggerClassName}>Contact the Host</DialogTrigger>

      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogTitle>Contact the Host</DialogTitle>
        <ContactHostForm slug={slug} />
      </DialogContent>
    </Dialog>
  );
}

function ContactHostForm({ slug }: EventDialogProps) {
  const [state, submitMessage, isPending] = useActionState(contactHost.bind(null, slug), {});
  const [message, setMessage] = useState('');
  const messageId = useId();
  const errorId = `${messageId}-error`;

  return (
    <form action={submitMessage} className="mt-4 space-y-3">
      <label className="block text-sm font-medium" htmlFor={messageId}>
        Message
      </label>
      <textarea
        aria-describedby={state.error ? errorId : undefined}
        aria-invalid={Boolean(state.error)}
        className={fieldClassName}
        id={messageId}
        name="message"
        onChange={(event) => setMessage(event.target.value)}
        readOnly={isPending || Boolean(state.success)}
        rows={4}
        value={message}
      />
      <SubmissionFeedback errorId={errorId} error={state.error} success={state.success} />
      <SubmissionButtons
        label="Send Message"
        pending={isPending}
        succeeded={Boolean(state.success)}
      />
    </form>
  );
}

export function ReportEventDialog({ slug }: EventDialogProps) {
  return (
    <Dialog>
      <DialogTrigger className={textTriggerClassName}>Report Event</DialogTrigger>

      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogTitle>Report Event</DialogTitle>
        <ReportEventForm slug={slug} />
      </DialogContent>
    </Dialog>
  );
}

function ReportEventForm({ slug }: EventDialogProps) {
  const [state, submitReport, isPending] = useActionState(reportEvent.bind(null, slug), {});
  const [reason, setReason] = useState('');
  const reasonId = useId();
  const errorId = `${reasonId}-error`;

  return (
    <form action={submitReport} className="mt-4 space-y-3">
      <label className="block text-sm font-medium" htmlFor={reasonId}>
        Reason
      </label>
      <textarea
        aria-describedby={state.error ? errorId : undefined}
        aria-invalid={Boolean(state.error)}
        className={fieldClassName}
        id={reasonId}
        name="reason"
        onChange={(event) => setReason(event.target.value)}
        readOnly={isPending || Boolean(state.success)}
        rows={4}
        value={reason}
      />
      <SubmissionFeedback errorId={errorId} error={state.error} success={state.success} />
      <SubmissionButtons
        label="Submit Report"
        pending={isPending}
        succeeded={Boolean(state.success)}
      />
    </form>
  );
}

function SubmissionFeedback({
  errorId,
  error,
  success,
}: {
  errorId: string;
  error?: string;
  success?: string;
}) {
  return (
    <>
      {error && <p id={errorId} role="alert" className="text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="text-sm text-green-800">{success}</p>}
    </>
  );
}

function SubmissionButtons({
  label,
  pending,
  succeeded,
}: {
  label: string;
  pending: boolean;
  succeeded: boolean;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <DialogClose className={cn(buttonVariants({ size: 'lg', variant: 'secondary' }), 'focus-visible:ring-neutral-700')}>
        {succeeded ? 'Done' : 'Cancel'}
      </DialogClose>
      {!succeeded && (
        <Button size="lg" type="submit" disabled={pending} className="focus-visible:ring-neutral-700">
          {label}
        </Button>
      )}
    </div>
  );
}
