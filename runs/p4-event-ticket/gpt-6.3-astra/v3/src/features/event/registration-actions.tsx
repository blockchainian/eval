'use client';

import { Forward } from 'lucide-react';
import { useState, useTransition, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  cancelRegistration,
  contactHost,
  inviteFriend,
  reportEvent,
  restoreRegistration,
} from './actions';

const fieldStyle = 'mt-2 block min-h-11 w-full rounded-lg border border-neutral-400 p-3 text-base';

export function InviteDialog() {
  return (
    <EventFormDialog
      trigger={
        <DialogTrigger className="ml-auto flex h-11 items-center gap-1.5 rounded-lg bg-[#f0eff2] px-3 hover:bg-neutral-200 md:h-[30px]">
          <Forward size={15} />
          Invite a Friend
        </DialogTrigger>
      }
      title="Invite a Friend"
      submitLabel="Send Invite"
      submitAction={inviteFriend}
    >
      Email
      <input type="email" name="submission" className={fieldStyle} />
    </EventFormDialog>
  );
}

export function ContactDialog() {
  return (
    <EventFormDialog
      trigger={
        <DialogTrigger className="hover:underline max-md:min-h-11">Contact the Host</DialogTrigger>
      }
      title="Contact the Host"
      submitLabel="Send Message"
      submitAction={contactHost}
    >
      Message
      <textarea name="submission" rows={4} className={fieldStyle} />
    </EventFormDialog>
  );
}

export function ReportDialog() {
  return (
    <EventFormDialog
      trigger={
        <DialogTrigger className="hover:underline max-md:min-h-11">Report Event</DialogTrigger>
      }
      title="Report Event"
      submitLabel="Submit Report"
      submitAction={reportEvent}
    >
      Reason
      <textarea name="submission" rows={4} className={fieldStyle} />
    </EventFormDialog>
  );
}

export function CancelDialog() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function confirmCancellation() {
    startTransition(async () => {
      const result = await cancelRegistration();
      setError(result.error);
    });
  }

  return (
    <Dialog>
      <DialogTrigger className="underline decoration-subtle underline-offset-3 max-md:min-h-11">
        canceling your registration
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancel registration?</DialogTitle>
        <DialogDescription className="my-4">Your ticket will no longer be valid.</DialogDescription>
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose className="min-h-11 px-3 text-sm">Keep Ticket</DialogClose>
          <Button
            variant="destructive"
            size="lg"
            disabled={isPending}
            onClick={confirmCancellation}
          >
            Cancel Registration
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function RestoreButton() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function registerAgain() {
    startTransition(async () => {
      const result = await restoreRegistration();
      setError(result.error);
    });
  }

  return (
    <>
      <Button size="lg" disabled={isPending} onClick={registerAgain}>
        Register Again
      </Button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

interface EventFormDialogProps {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
  submitLabel: string;
  submitAction: (input: string) => Promise<{ error?: string }>;
}

function EventFormDialog({
  trigger,
  title,
  children,
  submitLabel,
  submitAction,
}: EventFormDialogProps) {
  const [isOpen, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (isPending) {
          return;
        }
        setOpen(open);
        setError(undefined);
      }}
    >
      {trigger}
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <form
          className="mt-4 space-y-4 text-sm"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            startTransition(async () => {
              const result = await submitAction(String(fields.get('submission') ?? ''));
              setError(result.error);
              if (!result.error) {
                setOpen(false);
              }
            });
          }}
        >
          <label className="block">{children}</label>
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <DialogClose className="h-11 px-3">Cancel</DialogClose>
            <Button type="submit" size="lg" disabled={isPending}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
