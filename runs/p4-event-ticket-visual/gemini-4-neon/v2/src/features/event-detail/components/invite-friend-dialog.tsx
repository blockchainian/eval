'use client';

import { CornerUpRight, X } from 'lucide-react';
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
  initialInvitedEmails: string[];
}

export function InviteFriendDialog({
  initialInvitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [invitedEmails, setInvitedEmails] = useState<string[]>(initialInvitedEmails);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setSuccessMessage(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await inviteFriendAction(email);
      if (!result.ok) {
        setErrorMessage(result.error ?? 'Please provide a valid email address.');
        return;
      }

      if (result.data) {
        setInvitedEmails(result.data.invitedEmails);
        setSuccessMessage(`Invitation sent to ${result.data.invitedEmail}.`);
      }

      setEmail('');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-9 md:min-h-0"
          />
        }
      >
        <CornerUpRight className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),25rem)] rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Invite a Friend</DialogTitle>
            <DialogDescription className="mt-1">
              Send an email invitation to join this meetup.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close invite dialog"
                className="size-11 rounded-lg md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Friend&apos;s email
            </label>
            <input
              id="invite-friend-email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="friend@example.com"
              autoComplete="email"
              className="mt-1.5 min-h-11 w-full rounded-lg border border-black/15 bg-white px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-neutral-900 focus:outline-none md:min-h-10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {successMessage ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {successMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 md:h-9 md:min-h-0"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:h-9 md:min-h-0"
            >
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>

        {invitedEmails.length > 0 ? (
          <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Invited
            </p>
            <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-primary)]">
              {invitedEmails.map((invited) => (
                <li key={invited} className="truncate">
                  {invited}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
