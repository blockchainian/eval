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
  eventTitle: string;
  initialInvitedEmails: string[];
}

export function InviteFriendDialog({
  eventTitle,
  initialInvitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [invitedEmails, setInvitedEmails] = useState(initialInvitedEmails);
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
      const result = await inviteFriendAction(email);
      if (!result.ok) {
        setError(result.error ?? 'Could not send invitation.');
        return;
      }

      if (result.data) {
        setInvitedEmails(result.data.invitedEmails);
        setLastInvited(result.data.invitedEmail);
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
            className="min-h-11 rounded-[9px] bg-[var(--surface-control)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-control-hover)] md:h-[34px] md:min-h-0"
          />
        }
      >
        <Forward className="size-3.5 stroke-[1.8]" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Send an invitation to join {eventTitle}.
        </DialogDescription>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="block text-sm font-medium text-[var(--text-primary)]"
            >
              Friend&apos;s email
            </label>
            <input
              id="invite-friend-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (error) {
                  setError(null);
                }
              }}
              placeholder="friend@example.com"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'invite-friend-error' : undefined}
              className="mt-1.5 w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-colors placeholder:text-neutral-500 focus:border-neutral-900"
            />
            {error ? (
              <p
                id="invite-friend-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-red-700"
              >
                {error}
              </p>
            ) : null}
          </div>

          {lastInvited ? (
            <p
              role="status"
              aria-live="polite"
              className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900"
            >
              Invitation sent to {lastInvited}.
            </p>
          ) : null}

          {invitedEmails.length > 0 ? (
            <div className="rounded-xl bg-neutral-100/80 px-3 py-2.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Invited friends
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
