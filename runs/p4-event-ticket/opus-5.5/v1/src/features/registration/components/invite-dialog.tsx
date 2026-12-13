'use client';

import { CircleCheck, Forward, Mail } from 'lucide-react';
import { useActionState, useId, useRef, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/text-field';
import { inviteFriend } from '@/features/registration/actions';
import { inviteSchema } from '@/features/registration/schemas';
import { idleFormState, type FormState } from '@/lib/form-state';

export function InviteDialog({ invitedEmails }: { invitedEmails: string[] }) {
  const [session, setSession] = useState(0);

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) {
          setSession((value) => value + 1);
        }
      }}
    >
      <DialogTrigger className={buttonVariants({ variant: 'secondary' })}>
        <Forward aria-hidden className="size-4" />
        Invite a Friend
      </DialogTrigger>
      <DialogContent>
        <DialogCloseButton />
        <InviteForm key={session} initialInvites={invitedEmails} />
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ initialInvites }: { initialInvites: string[] }) {
  const [state, formAction, pending] = useActionState(submitInvite, idleFormState);
  const [clientError, setClientError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const fieldId = useId();
  const errorId = useId();

  async function submitInvite(previous: FormState, formData: FormData): Promise<FormState> {
    const next = await inviteFriend(previous, formData);
    if (next.status === 'success') {
      formRef.current?.reset();
    }

    return next;
  }

  const serverError = state.status === 'error' ? state.message : null;
  const error = clientError ?? serverError;
  const invites = state.status === 'success' && state.items ? state.items : initialInvites;

  return (
    <div className="flex flex-col">
      <DialogTitle className="pr-8">Invite a Friend</DialogTitle>
      <DialogDescription className="mt-1">
        We&apos;ll email them a link to this event so they can register.
      </DialogDescription>

      <form
        ref={formRef}
        action={formAction}
        noValidate
        onSubmit={(event) => {
          const email = new FormData(event.currentTarget).get('email');
          const parsed = inviteSchema.safeParse({ email });
          if (!parsed.success) {
            event.preventDefault();
            setClientError(parsed.error.issues[0].message);
            return;
          }

          setClientError(null);
        }}
        className="mt-4"
      >
        <label htmlFor={fieldId} className="text-sm font-medium text-ink">
          Email address
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <Input
            id={fieldId}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="friend@example.com"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={() => setClientError(null)}
            className="min-w-0 flex-1"
          />
          <Button type="submit" disabled={pending} focusableWhenDisabled className="md:h-10">
            {pending ? 'Sending…' : 'Send Invite'}
          </Button>
        </div>
        <p id={errorId} aria-live="polite" className="min-h-5 pt-1 text-[13px] text-destructive">
          {error}
        </p>
      </form>

      <p role="status" className="sr-only">
        {state.status === 'success' ? state.message : ''}
      </p>
      {state.status === 'success' ? (
        <p className="flex items-center gap-2 text-sm font-medium text-ink">
          <CircleCheck aria-hidden className="size-4" />
          {state.message}
        </p>
      ) : null}

      {invites.length > 0 ? (
        <div className="mt-4 border-t border-hairline pt-3">
          <p className="text-xs font-medium text-ink-secondary">Invited</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {invites.map((email) => (
              <li key={email} className="flex min-w-0 items-center gap-2 text-sm text-ink">
                <Mail aria-hidden className="size-3.5 shrink-0 text-ink-tertiary" />
                <span className="truncate" title={email}>
                  {email}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
