'use client';

import { useState, useTransition } from 'react';
import { Share, X } from 'lucide-react';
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
  initialInvitedEmails: string[];
}

export function InviteFriendDialog({
  eventSlug,
  eventTitle,
  initialInvitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [invitedEmails, setInvitedEmails] = useState(initialInvitedEmails);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
      setSuccessMessage(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await inviteFriendAction({
        slug: eventSlug,
        email,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      setInvitedEmails(result.data.invitedEmails);
      setSuccessMessage(`Invitation sent to ${result.data.invitedEmail}.`);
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
            className="min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-neutral-200/90 md:min-h-9"
          />
        }
      >
        <Share className="size-4" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Invite a Friend</DialogTitle>
            <DialogDescription className="mt-1">
              Send an invitation for {eventTitle} by email.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close invite dialog"
                className="size-8 shrink-0"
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
              aria-invalid={error ? 'true' : undefined}
              className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-neutral-500 focus:border-neutral-400 focus:ring-2 focus:ring-neutral-900/10 focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          {successMessage && (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {successMessage}
            </p>
          )}

          {invitedEmails.length > 0 && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Invited ({invitedEmails.length})
              </p>
              <ul className="mt-1 space-y-0.5 text-xs text-[var(--text-primary)]">
                {invitedEmails.map((invited) => (
                  <li key={invited} className="truncate">
                    {invited}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={<Button type="button" variant="ghost" size="sm" />}
            >
              Close
            </DialogClose>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
