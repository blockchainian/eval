'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, Forward, X } from 'lucide-react';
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
  const [invitedEmails, setInvitedEmails] = useState<string[]>(
    initialInvitedEmails,
  );
  const [lastInvited, setLastInvited] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean): void {
    setOpen(nextOpen);
    if (!nextOpen) {
      setErrorMessage(null);
      setLastInvited(null);
      setEmail('');
    }
  }

  function submitInvite(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setErrorMessage(null);
    setLastInvited(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    startTransition(async () => {
      const result = await inviteFriendAction(trimmed);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setInvitedEmails(result.invitedEmails);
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
            className="text-[13.5px] font-medium text-[#131517]"
          />
        }
      >
        <Forward className="size-4 text-[#5c6168]" strokeWidth={1.9} />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent>
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Invite a Friend</DialogTitle>
            <DialogDescription className="mt-1">
              Send an email invitation for {eventTitle}.
            </DialogDescription>
          </div>
          <DialogClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close invite friend dialog"
                className="-mt-1 -mr-1.5"
              />
            }
          >
            <X className="size-4" />
          </DialogClose>
        </div>

        <form onSubmit={submitInvite} noValidate className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="mb-1.5 block text-xs font-medium text-[#5c6168]"
            >
              Friend&apos;s email
            </label>
            <input
              id="invite-friend-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="friend@example.com"
              autoComplete="email"
              className="h-11 w-full rounded-xl border border-[rgba(19,21,23,0.12)] bg-[#f8f8fa] px-3.5 text-sm text-[#131517] placeholder:text-[#878c94] outline-none transition-colors focus:border-[#131517]/35 focus:bg-white md:h-10"
            />
            {errorMessage ? (
              <p role="alert" className="mt-1.5 text-xs text-[#d92d20]">
                {errorMessage}
              </p>
            ) : null}
          </div>

          {lastInvited ? (
            <div className="flex items-center gap-2 rounded-xl border border-[rgba(19,21,23,0.08)] bg-[#f8f8fa] px-3 py-2.5 text-xs text-[#131517]">
              <CheckCircle2 className="size-4 shrink-0" strokeWidth={2} />
              <span className="truncate">
                Invitation sent to <strong>{lastInvited}</strong>.
              </span>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <DialogClose render={<Button type="button" variant="secondary" />}>
              Close
            </DialogClose>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>

        {invitedEmails.length > 0 ? (
          <div className="mt-4 border-t border-[rgba(19,21,23,0.08)] pt-3.5">
            <p className="text-xs font-medium text-[#5c6168]">
              Invited ({invitedEmails.length})
            </p>
            <ul className="mt-2 space-y-1.5">
              {invitedEmails.map((invited) => (
                <li
                  key={invited}
                  className="truncate rounded-lg bg-[#f8f8fa] px-2.5 py-1.5 text-xs text-[#131517]"
                >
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
