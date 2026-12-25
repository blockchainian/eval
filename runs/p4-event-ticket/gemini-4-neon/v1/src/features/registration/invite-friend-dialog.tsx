'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Share2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { inviteFriendAction } from '@/features/registration/registration-actions';

interface InviteFriendDialogProps {
  slug: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({
  slug,
  invitedEmails,
}: InviteFriendDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [friendEmail, setFriendEmail] = useState('');
  const [sentEmails, setSentEmails] = useState<string[]>(invitedEmails);
  const [lastInvitedEmail, setLastInvitedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);
    if (nextOpen) {
      setSentEmails(invitedEmails);
      setErrorMessage(null);
      setLastInvitedEmail(null);
    }
  }

  function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setLastInvitedEmail(null);

    const trimmedEmail = friendEmail.trim();
    if (trimmedEmail.length === 0) {
      setErrorMessage('Please provide a valid email address.');
      return;
    }

    startTransition(async () => {
      const result = await inviteFriendAction({
        slug,
        email: trimmedEmail,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setSentEmails(result.invitedEmails);
      setLastInvitedEmail(result.invitedEmail);
      setFriendEmail('');
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 md:min-h-9"
          />
        }
      >
        <Share2 className="size-4" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Invite a Friend</DialogTitle>
            <DialogDescription className="mt-1">
              Enter your friend&apos;s email address to send an event invite.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close invite dialog"
                className="size-8 rounded-full"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form noValidate onSubmit={handleInviteSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="invite-friend-email"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Email Address
            </label>
            <input
              id="invite-friend-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="friend@example.com"
              value={friendEmail}
              onChange={(event) => setFriendEmail(event.target.value)}
              disabled={isPending}
              aria-invalid={errorMessage ? true : undefined}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-neutral-500 outline-none transition-colors focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/15 disabled:opacity-50"
            />
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {errorMessage}
            </p>
          ) : null}

          {lastInvitedEmail ? (
            <p
              role="status"
              className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
            >
              Invitation sent to {lastInvitedEmail}.
            </p>
          ) : null}

          {sentEmails.length > 0 ? (
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Invited Friends
              </p>
              <ul className="space-y-1 text-sm text-[var(--text-primary)]">
                {sentEmails.map((invitedEmail) => (
                  <li key={invitedEmail} className="truncate">
                    {invitedEmail}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 md:min-h-9"
                />
              }
            >
              Close
            </DialogClose>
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
