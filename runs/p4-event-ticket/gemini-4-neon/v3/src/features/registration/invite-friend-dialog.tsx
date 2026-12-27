'use client';

import { type FormEvent, useState, useTransition } from 'react';
import { Forward } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { inviteFriendAction } from '@/features/registration/actions';
import { cn } from '@/utils/cn';

interface InviteFriendDialogProps {
  invitedEmails: string[];
}

export function InviteFriendDialog({ invitedEmails }: InviteFriendDialogProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmationNotice, setConfirmationNotice] = useState<string | null>(
    null,
  );
  const [recentInvitedEmails, setRecentInvitedEmails] = useState<string[]>([]);
  const [isSubmitting, startTransition] = useTransition();

  const displayedInvitedEmails =
    recentInvitedEmails.length >= invitedEmails.length
      ? recentInvitedEmails
      : invitedEmails;

  function handleOpenChange(nextOpen: boolean) {
    setIsDialogOpen(nextOpen);
    if (nextOpen) {
      setErrorMessage(null);
      setConfirmationNotice(null);
    }
  }

  function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmationNotice(null);

    startTransition(async () => {
      const actionResult = await inviteFriendAction(inviteEmail);

      if (!actionResult.ok) {
        setErrorMessage(actionResult.error);
        return;
      }

      setRecentInvitedEmails(actionResult.invitedEmails);
      setConfirmationNotice(`Invitation sent to ${actionResult.invitedEmail}.`);
      setInviteEmail('');
    });
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger
        type="button"
        className="inline-flex h-[34px] items-center gap-1.5 rounded-lg bg-[#eeedf1] px-3 text-[13px] font-medium text-[#3d4147] transition-colors hover:bg-[#e5e4e9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#131517]/25 max-md:min-h-[44px] motion-reduce:transition-none"
      >
        <Forward className="size-3.5" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          Enter your friend&apos;s email address to send an event invite.
        </DialogDescription>

        <form onSubmit={handleInviteSubmit} noValidate className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="invite-friend-email"
              className="block text-[13px] font-medium text-[#131517]"
            >
              Email Address
            </label>
            <input
              id="invite-friend-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="friend@example.com"
              value={inviteEmail}
              onChange={(event) => {
                setInviteEmail(event.target.value);
              }}
              className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-[14px] text-[#131517] placeholder:text-[#5c6168] focus-visible:border-[#131517] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#131517]/20 max-md:min-h-[44px]"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-[13px] text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {confirmationNotice ? (
            <p role="status" className="text-[13px] text-emerald-700">
              {confirmationNotice}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <DialogClose
              type="button"
              className={cn(
                buttonVariants({ variant: 'secondary' }),
                'max-md:min-h-[44px]',
              )}
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="max-md:min-h-[44px]"
            >
              {isSubmitting ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>

        {displayedInvitedEmails.length > 0 ? (
          <div className="mt-4 border-t border-neutral-200 pt-3">
            <p className="text-[12px] font-medium text-[#5c6168]">
              Invited Friends
            </p>
            <ul className="mt-1.5 space-y-1 text-[13px] text-[#131517]">
              {displayedInvitedEmails.map((email) => (
                <li key={email} className="truncate">
                  {email}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
