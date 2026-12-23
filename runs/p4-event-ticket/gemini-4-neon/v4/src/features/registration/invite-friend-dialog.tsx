'use client';

import { Share, X } from 'lucide-react';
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
import { inviteFriendAction } from '@/features/registration/actions';

interface InviteFriendDialogProps {
  eventSlug: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({
  eventSlug,
  invitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [friendEmail, setFriendEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setStatusMessage(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    startTransition(async () => {
      const result = await inviteFriendAction({
        slug: eventSlug,
        email: friendEmail,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setFriendEmail('');
      setStatusMessage(`Invitation sent to ${result.invitedEmail}.`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[#e5e3ea] md:min-h-9"
          />
        }
      >
        <Share className="size-3.5" aria-hidden="true" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Invite a Friend</DialogTitle>
            <DialogDescription className="mt-1">
              Share this event by sending an email invitation.
            </DialogDescription>
          </div>

          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close invite dialog"
                className="min-h-11 min-w-11 shrink-0 rounded-full md:min-h-8 md:min-w-8 md:size-8"
              />
            }
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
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
              value={friendEmail}
              onChange={(e) => {
                setFriendEmail(e.target.value);
              }}
              placeholder="friend@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-neutral-400 focus:bg-white md:h-10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {statusMessage ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              {statusMessage}
            </p>
          ) : null}

          {invitedEmails.length > 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2.5">
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                Invited
              </p>
              <ul className="mt-1 space-y-1 text-xs text-[var(--text-primary)]">
                {invitedEmails.map((invited) => (
                  <li key={invited} className="truncate">
                    {invited}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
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
