'use client';

import { Forward } from 'lucide-react';
import { useActionState, useId } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { inviteFriendAction } from '@/features/registration/actions';
import { IDLE_MUTATION_RESULT } from '@/types/mutation-result';

interface InviteFriendDialogProps {
  eventSlug: string;
  invitedEmails: string[];
}

export function InviteFriendDialog({ eventSlug, invitedEmails }: InviteFriendDialogProps) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="soft" size="responsive" className="sm:ml-auto" />}
      >
        <Forward aria-hidden className="size-4" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          We will email them a link to this event.
        </DialogDescription>

        <InviteFriendForm eventSlug={eventSlug} />

        {invitedEmails.length > 0 && (
          <section aria-labelledby="invited-friends-heading" className="mt-4">
            <h3 id="invited-friends-heading" className="text-sm font-medium">
              Invited
            </h3>
            <ul className="mt-1 max-h-32 overflow-y-auto text-sm/6 text-secondary">
              {invitedEmails.map((invitedEmail) => (
                <li key={invitedEmail} className="truncate">
                  {invitedEmail}
                </li>
              ))}
            </ul>
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InviteFriendForm({ eventSlug }: { eventSlug: string }) {
  const [result, submitAction, isInviting] = useActionState(
    inviteFriendAction,
    IDLE_MUTATION_RESULT,
  );
  const emailFieldId = useId();
  const errorId = useId();
  const hasError = result.status === 'error';

  return (
    <form action={submitAction} noValidate className="mt-4 grid gap-2">
      <input type="hidden" name="eventSlug" value={eventSlug} />

      <label htmlFor={emailFieldId} className="text-sm font-medium">
        Email
      </label>
      <input
        id={emailFieldId}
        type="email"
        name="email"
        autoComplete="off"
        required
        defaultValue={hasError ? result.submittedText : undefined}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        className="h-11 w-full rounded-lg border border-control-border bg-elevated px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/70 aria-invalid:border-danger"
      />
      {hasError && (
        <p id={errorId} role="alert" className="text-sm text-danger">
          {result.errorMessage}
        </p>
      )}
      {result.status === 'success' && (
        <p role="status" className="text-sm text-secondary">
          Your invitation has been sent.
        </p>
      )}

      <div className="mt-2 grid grid-cols-2 gap-2">
        <DialogClose render={<Button variant="soft" size="lg" />}>Close</DialogClose>
        <Button type="submit" size="lg" disabled={isInviting}>
          Send Invite
        </Button>
      </div>
    </form>
  );
}
