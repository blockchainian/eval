'use client';

import { Share2 } from 'lucide-react';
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
  eventTitle: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({
  eventTitle,
  invitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastInvited, setLastInvited] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) {
      setError(null);
      setLastInvited(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLastInvited(null);

    startTransition(async () => {
      const result = await inviteFriendAction({ email });
      if (!result.ok) {
        setError(result.error);
        return;
      }

      setLastInvited(result.invitedEmail);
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
            className="min-h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-control)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-neutral-200/80 md:min-h-9"
          />
        }
      >
        <Share2 className="size-3.5" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)] p-6">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Send an email invitation to join {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="block text-xs font-medium text-[var(--text-primary)]"
            >
              Friend&apos;s Email
            </label>
            <input
              id="invite-friend-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="friend@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-neutral-900/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900/10 md:h-10"
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}

          {lastInvited ? (
            <p role="status" className="text-xs font-medium text-emerald-700">
              Invitation sent to {lastInvited}.
            </p>
          ) : null}

          {invitedEmails.length > 0 ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3">
              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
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
                <Button type="button" variant="secondary" className="min-h-11 md:min-h-9" />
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
