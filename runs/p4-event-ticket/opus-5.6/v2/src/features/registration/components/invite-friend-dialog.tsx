'use client';

import { Share } from 'lucide-react';
import { useActionState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogSuccess,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { FormField } from '@/components/ui/form-field';
import { inviteFriend } from '@/features/registration/actions/invite-friend';
import { cn } from '@/utils/cn';

function InviteFriendForm() {
  const [submission, submitForm, isPending] = useActionState(inviteFriend, { status: 'idle' });

  if (submission.status === 'success') {
    return <DialogSuccess>Invitation sent to {submission.submittedText}.</DialogSuccess>;
  }

  return (
    <form action={submitForm} noValidate className="mt-4 flex flex-col gap-4">
      <FormField
        label="Email address"
        errorMessage={submission.status === 'error' ? submission.message : undefined}
      >
        {(controlProps) => (
          <input
            {...controlProps}
            type="email"
            name="email"
            autoComplete="off"
            required
            defaultValue={submission.status === 'error' ? submission.submittedText : ''}
          />
        )}
      </FormField>

      <Button type="submit" size="lg" disabled={isPending}>
        Send Invite
      </Button>
    </form>
  );
}

export function InviteFriendDialog() {
  return (
    <Dialog>
      <DialogTrigger
        className={cn(buttonVariants({ variant: 'secondary' }), 'max-md:w-full md:ml-auto')}
      >
        <Share className="size-4" aria-hidden="true" />
        Invite a Friend
      </DialogTrigger>

      <DialogContent>
        <DialogTitle>Invite a Friend</DialogTitle>
        <DialogDescription className="mt-1">
          We will email your friend an invitation to this event.
        </DialogDescription>
        <InviteFriendForm />
      </DialogContent>
    </Dialog>
  );
}
