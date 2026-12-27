'use client';

import { SubmissionDialog } from '@/components/domain/submission-dialog';
import { buttonVariants } from '@/components/ui/button';
import { inviteFriendAction } from '@/features/registration/actions';
import { cn } from '@/utils/cn';

export function InviteFriendDialog() {
  return (
    <SubmissionDialog
      triggerClassName={cn(
        buttonVariants({ variant: 'secondary', size: 'sm' }),
        'cursor-pointer sm:ml-auto',
      )}
      triggerContent={
        <>
          <ShareArrowIcon />
          Invite a Friend
        </>
      }
      title="Invite a Friend"
      description="We will email your friend an invitation to this event."
      fieldLabel="Email address"
      submitLabel="Send Invite"
      submitAction={inviteFriendAction}
      renderField={(fieldProps) => (
        <input
          {...fieldProps}
          name="email"
          type="email"
          autoComplete="off"
          placeholder="friend@example.com"
          required
        />
      )}
    />
  );
}

function ShareArrowIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4"
    >
      <path d="m13.5 4.5 8 7-8 7v-4c-5 0-8.5 1.5-11 5 .5-6.5 4.5-10.7 11-11Z" />
    </svg>
  );
}
