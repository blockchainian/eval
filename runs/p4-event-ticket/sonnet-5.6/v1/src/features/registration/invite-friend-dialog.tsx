'use client';

import { Share } from 'lucide-react';
import { type FormEvent, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { inviteFriend } from '@/features/registration/actions';

export function InviteFriendDialog() {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="secondary" className="ml-auto max-md:h-11" />}
      >
        <Share aria-hidden className="size-4" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Invite a Friend</DialogTitle>
        <InviteFriendForm />
      </DialogContent>
    </Dialog>
  );
}

// Mounted with the popup, so its state resets each time the dialog closes.
function InviteFriendForm() {
  const [friendEmail, setFriendEmail] = useState('');
  const [invitedEmail, setInvitedEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSending, startSending] = useTransition();

  function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startSending(async () => {
      const result = await inviteFriend(friendEmail);
      if (!result.ok) {
        setErrorMessage(result.error);
        setInvitedEmail(null);
        return;
      }

      setErrorMessage(null);
      setInvitedEmail(friendEmail.trim());
      setFriendEmail('');
    });
  }

  return (
    <form noValidate onSubmit={sendInvite} className="mt-3 flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium text-neutral-800">
        Friend&apos;s email
        <input
          type="email"
          value={friendEmail}
          onChange={(event) => setFriendEmail(event.target.value)}
          className="h-11 rounded-lg border border-neutral-300 px-3 text-base font-normal md:text-sm"
        />
      </label>

      {errorMessage && (
        <p role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      )}
      {invitedEmail && (
        <p role="status" className="text-sm break-words text-neutral-700">
          Invite sent to {invitedEmail}.
        </p>
      )}

      <div className="flex justify-end gap-2">
        <DialogClose render={<Button variant="ghost" className="max-md:h-11" />}>
          Close
        </DialogClose>
        <Button type="submit" disabled={isSending} className="max-md:h-11">
          Send Invite
        </Button>
      </div>
    </form>
  );
}
