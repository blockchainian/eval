'use client';

import { Forward } from 'lucide-react';
import { useState, useTransition } from 'react';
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
  const [invitedEmails, setInvitedEmails] = useState(initialInvitedEmails);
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

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await inviteFriendAction({
        slug: eventSlug,
        email,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setInvitedEmails(result.invitedEmails);
      setEmail('');
      setSuccessMessage(`Invitation sent to ${result.invitedEmail}.`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-11 rounded-lg bg-[var(--surface-control)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-9"
          />
        }
      >
        <Forward className="size-3.5" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Send an invitation to join {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
              }}
              placeholder="friend@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-neutral-400 focus:ring-2 focus:ring-neutral-900/10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {successMessage ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
              {successMessage}
            </p>
          ) : null}

          {invitedEmails.length > 0 ? (
            <div className="rounded-xl bg-neutral-50 p-3">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Invited ({invitedEmails.length})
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

          <div className="flex items-center justify-end gap-2">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11 md:h-9"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              disabled={isPending}
              className="h-11 md:h-9"
            >
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
