'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { Forward } from 'lucide-react';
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
  slug: string;
  eventTitle: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({
  slug,
  eventTitle,
  invitedEmails,
}: InviteFriendDialogProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    startTransition(async () => {
      const result = await inviteFriendAction({
        slug,
        email: email.trim(),
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setEmail('');
      setSuccessMessage(`Invitation sent to ${result.invitedEmail}.`);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);

        if (!nextOpen) {
          setErrorMessage(null);
          setSuccessMessage(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            className="h-11 rounded-[10px] bg-[var(--surface-control)] px-3.5 text-[13.5px] font-medium text-[var(--text-primary)] hover:bg-[#dfe0e6] md:h-9"
          />
        }
      >
        <Forward className="size-4 text-[var(--text-secondary)]" aria-hidden="true" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)] p-5">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Send an invitation for {eventTitle} by email.
        </DialogDescription>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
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
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@example.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-neutral-900 focus:outline-none"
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

          {invitedEmails.length > 0 ? (
            <div className="rounded-xl bg-neutral-50 p-3">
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
          ) : null}

          <div className="mt-1 flex justify-end gap-2">
            <DialogClose
              render={
                <Button type="button" variant="secondary" className="min-h-11 md:min-h-0" />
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
