'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { IDLE_ACTION_STATE } from '@/types/action';
import { inviteFriend } from '@/features/registration/actions';

export function InviteFriendDialog() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="soft" size="compact" className="gap-1.5" />}>
        <ForwardArrowIcon />
        Invite a Friend
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          We’ll email your friend a link to this event.
        </DialogDescription>

        <InviteFriendForm />
      </DialogContent>
    </Dialog>
  );
}

/** Separate from the dialog so that closing the dialog resets the form. */
function InviteFriendForm() {
  const [friendEmail, setFriendEmail] = useState('');
  const [inviteState, inviteFriendAction, isPending] = useActionState(
    inviteFriend,
    IDLE_ACTION_STATE,
  );

  return (
    <form action={inviteFriendAction} noValidate className="mt-4 flex flex-col gap-4">
      <FormField
        name="email"
        label="Friend's email"
        errorMessage={inviteState.status === 'error' ? inviteState.message : undefined}
        control={
          <input
            type="email"
            autoComplete="off"
            value={friendEmail}
            onChange={(changeEvent) => setFriendEmail(changeEvent.target.value)}
          />
        }
      />

      <Button type="submit" size="lg" disabled={isPending}>
        Send Invite
      </Button>

      {inviteState.status === 'success' && (
        <p role="status" className="text-sm wrap-anywhere text-secondary">
          {inviteState.message}
        </p>
      )}
    </form>
  );
}

function ForwardArrowIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <path d="M9 2.75 14.25 7.5 9 12.25V9.5C5.5 9.5 3.25 10.5 1.75 13 2 9 4.5 5.75 9 5.5Z" />
    </svg>
  );
}
