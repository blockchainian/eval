'use client';

import { Forward } from 'lucide-react';
import { type FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { inviteFriendAction } from '@/features/event-detail/actions';

interface InviteFriendDialogProps {
  eventSlug: string;
  eventTitle: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({
  eventSlug,
  eventTitle,
  invitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationText, setConfirmationText] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setErrorMessage(null);
      setConfirmationText(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmationText(null);

    startTransition(async () => {
      const result = await inviteFriendAction(eventSlug, emailInput);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setEmailInput('');
      setConfirmationText(`Invitation sent to ${result.invitedEmail}.`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 rounded-lg bg-[var(--surface-control)] px-3 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-8 md:min-h-0"
          >
            <Forward className="size-3.5" aria-hidden="true" />
            <span>Invite a Friend</span>
          </Button>
        }
      />

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Send an invitation email for {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 flex flex-col gap-3">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Friend&apos;s Email
            </label>
            <input
              id="invite-friend-email"
              name="email"
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="friend@example.com"
              className="mt-1.5 min-h-11 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-[var(--text-primary)] outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 md:min-h-10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {confirmationText ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {confirmationText}
            </p>
          ) : null}

          {invitedEmails.length > 0 ? (
            <div className="rounded-lg bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--text-secondary)]">
              <p className="font-medium text-[var(--text-primary)]">Invited</p>
              <ul className="mt-1 flex flex-col gap-0.5">
                {invitedEmails.map((invitedEmail) => (
                  <li key={invitedEmail} className="truncate">
                    {invitedEmail}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="mt-2 flex items-center justify-end gap-2">
            <DialogClose
              render={
                <Button type="button" variant="secondary" className="min-h-11 md:min-h-9">
                  Close
                </Button>
              }
            />
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:min-h-9"
            >
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
