'use client';

import { CornerUpRight } from 'lucide-react';
import { useId, useState, useTransition } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { inviteFriendAction } from '@/features/registration/registration-actions';

const inviteEmailSchema = z
  .string()
  .trim()
  .email('Please provide a valid email address.');

interface InviteFriendDialogProps {
  initialInvitedEmails: string[];
}

export function InviteFriendDialog({
  initialInvitedEmails,
}: InviteFriendDialogProps) {
  const emailInputId = useId();
  const [open, setOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [invitedEmails, setInvitedEmails] =
    useState<string[]>(initialInvitedEmails);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setErrorMessage(null);
      setConfirmationMessage(null);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setConfirmationMessage(null);

    const parsedEmail = inviteEmailSchema.safeParse(emailInput);
    if (!parsedEmail.success) {
      setErrorMessage(
        parsedEmail.error.issues[0]?.message ??
          'Please provide a valid email address.',
      );
      return;
    }

    startTransition(async () => {
      const result = await inviteFriendAction(parsedEmail.data);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      setInvitedEmails(result.invitedEmails);
      setEmailInput('');
      setConfirmationMessage(`Invitation sent to ${result.invitedEmail}.`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-lg bg-[#eeedf1] px-3 text-[13px] font-medium text-[#3f444a] transition-colors outline-none hover:bg-[#e4e3e8] focus-visible:ring-2 focus-visible:ring-neutral-900/20 md:h-8">
        <CornerUpRight className="size-3.5" aria-hidden="true" />
        <span>Invite a Friend</span>
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),24rem)]">
        <DialogTitle className="text-[16px] font-semibold text-[#131517]">
          Invite a Friend
        </DialogTitle>
        <DialogDescription className="mt-1 text-[13px] text-[#5c6168]">
          Send an invitation email so a friend can register for this event.
        </DialogDescription>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor={emailInputId}
              className="block text-[13px] font-medium text-[#131517]"
            >
              Friend&apos;s email
            </label>
            <input
              id={emailInputId}
              type="email"
              name="email"
              autoComplete="email"
              placeholder="friend@example.com"
              value={emailInput}
              onChange={(event) => {
                setEmailInput(event.target.value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              aria-invalid={errorMessage ? true : undefined}
              className="mt-1.5 h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-[14px] text-[#131517] placeholder:text-[#6a7078] outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/15 md:h-10"
            />
          </div>

          {errorMessage ? (
            <p role="alert" className="text-[13px] font-medium text-red-700">
              {errorMessage}
            </p>
          ) : null}

          {confirmationMessage ? (
            <p role="status" className="text-[13px] font-medium text-emerald-700">
              {confirmationMessage}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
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

        {invitedEmails.length > 0 ? (
          <div className="mt-4 border-t border-neutral-200 pt-3">
            <p className="text-[12px] font-medium text-[#5c6168]">
              Invited friends ({invitedEmails.length})
            </p>
            <ul className="mt-1.5 space-y-1 text-[13px] text-[#131517]">
              {invitedEmails.map((invitedEmail) => (
                <li key={invitedEmail} className="truncate">
                  {invitedEmail}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
