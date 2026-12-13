'use client';

import { Share, X } from 'lucide-react';
import { useState, useTransition, type FormEvent } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { sendFriendInvite } from '@/features/registration/actions';
import { cn } from '@/utils/cn';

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
      const result = await sendFriendInvite({
        slug: eventSlug,
        email,
      });

      if (!result.ok) {
        setErrorMessage(result.error ?? 'Could not send invite.');
        return;
      }

      setSuccessMessage(`Invitation sent to ${result.data?.invitedEmail ?? email}.`);
      setEmail('');
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        className={cn(
          buttonVariants({ variant: 'secondary' }),
          'min-h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-sm font-medium text-[var(--text-primary)] hover:bg-neutral-200/90 md:min-h-9 md:h-9 md:px-3 md:text-[13px]',
        )}
      >
        <Share className="size-4" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <DialogTitle>Invite a Friend</DialogTitle>
            <DialogDescription>
              Send an email invitation to {eventTitle}.
            </DialogDescription>
          </div>

          <DialogClose
            aria-label="Close invite dialog"
            className={cn(
              buttonVariants({ variant: 'ghost', size: 'icon' }),
              'size-11 shrink-0 rounded-xl md:size-8 md:rounded-lg',
            )}
          >
            <X className="size-4" aria-hidden="true" />
          </DialogClose>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          <label
            htmlFor="invite-email-input"
            className="text-xs font-medium text-[var(--text-secondary)]"
          >
            Friend&apos;s email
          </label>
          <input
            id="invite-email-input"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="friend@example.com"
            className="h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-neutral-400 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 md:h-10"
          />

          {errorMessage && (
            <p role="alert" className="text-xs text-red-700">
              {errorMessage}
            </p>
          )}

          {successMessage && (
            <p
              role="status"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)]"
            >
              {successMessage}
            </p>
          )}

          {invitedEmails.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-1">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Invited ({invitedEmails.length})
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {invitedEmails.map((invited) => (
                  <li
                    key={invited}
                    className="max-w-full truncate rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-xs text-[var(--text-secondary)]"
                  >
                    {invited}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => handleOpenChange(false)}
              className="min-h-11 md:min-h-9"
            >
              Close
            </Button>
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
