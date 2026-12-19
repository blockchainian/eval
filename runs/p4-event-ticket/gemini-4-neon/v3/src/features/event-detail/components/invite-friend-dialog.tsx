'use client';

import { Share, X } from 'lucide-react';
import { useState, useTransition, type FormEvent } from 'react';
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
  const [email, setEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successEmail, setSuccessEmail] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setSuccessEmail(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessEmail(null);

    startTransition(async () => {
      const result = await inviteFriendAction({
        slug: eventSlug,
        email,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setEmail('');
      setSuccessEmail(result.data.invitedEmail);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 rounded-xl bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-neutral-200 md:min-h-0 md:h-9 md:rounded-lg md:px-3 md:text-[13px]"
          />
        }
      >
        <Share className="size-3.5" aria-hidden="true" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <div className="flex items-center justify-between gap-2">
          <DialogTitle>Invite a Friend</DialogTitle>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close invite dialog"
                className="size-11 rounded-full md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <DialogDescription className="mt-1">
          Send an invitation to join you at {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Friend&apos;s Email
            </label>
            <input
              id="invite-friend-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:bg-white md:h-10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {successEmail ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              Invitation sent to {successEmail}.
            </p>
          ) : null}

          {invitedEmails.length > 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Invited ({invitedEmails.length})
              </p>
              <ul className="mt-1.5 space-y-1">
                {invitedEmails.map((invited) => (
                  <li
                    key={invited}
                    className="truncate text-xs text-[var(--text-primary)]"
                  >
                    {invited}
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
                  variant="secondary"
                  className="min-h-11 md:min-h-0"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-11 md:min-h-0"
            >
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
