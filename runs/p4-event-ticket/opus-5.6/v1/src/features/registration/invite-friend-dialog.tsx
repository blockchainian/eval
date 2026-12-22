'use client';

import { Share } from 'lucide-react';
import { useActionState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogDismissButton,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { ErrorMessage, TextInput } from '@/components/ui/text-field';
import { inviteFriendAction } from '@/features/registration/actions';
import { cn } from '@/utils/cn';

interface InviteFriendDialogProps {
  eventSlug: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({ eventSlug, invitedEmails }: InviteFriendDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        className={cn(buttonVariants({ variant: 'secondary' }), 'max-md:w-full md:ml-auto')}
      >
        <Share aria-hidden className="size-4" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent className="w-[min(calc(100vw-2rem),26rem)]">
        <DialogDismissButton />
        <DialogTitle className="pr-10">Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          We will email them an invitation to this event.
        </DialogDescription>

        <InviteFriendForm eventSlug={eventSlug} />

        {invitedEmails.length > 0 && (
          <div className="mt-5 border-t border-hairline pt-4">
            <h3 id="invited-friends-heading" className="text-sm font-medium">
              Invited
            </h3>
            <ul
              aria-labelledby="invited-friends-heading"
              className="mt-1.5 flex flex-col gap-1 text-sm text-ink-muted"
            >
              {invitedEmails.map((invitedEmail) => (
                <li key={invitedEmail} className="truncate">
                  {invitedEmail}
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InviteFriendForm({ eventSlug }: { eventSlug: string }) {
  const [formState, submitInvitation, isPending] = useActionState(inviteFriendAction, {
    status: 'idle',
  });
  const hasError = formState.status === 'error';

  return (
    <form action={submitInvitation} noValidate className="mt-4">
      <input type="hidden" name="eventSlug" value={eventSlug} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="friend-email" className="text-sm font-medium">
          Email
        </label>
        <TextInput
          id="friend-email"
          name="email"
          type="email"
          autoComplete="off"
          placeholder="friend@example.com"
          required
          defaultValue={hasError ? formState.submittedText : ''}
          aria-invalid={hasError}
          aria-describedby={hasError ? 'friend-email-error' : undefined}
        />
        {hasError && <ErrorMessage id="friend-email-error">{formState.errorMessage}</ErrorMessage>}
      </div>

      <Button type="submit" disabled={isPending} className="mt-4 w-full">
        {isPending ? 'Sending…' : 'Send Invite'}
      </Button>

      <p role="status" className="text-sm text-green-800 not-empty:mt-3">
        {formState.status === 'success' && `Invitation sent to ${formState.submittedText.trim()}.`}
      </p>
    </form>
  );
}
