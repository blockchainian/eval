'use client';

import { ChevronRight, Forward } from 'lucide-react';
import { useEffect, useOptimistic, useState, useTransition } from 'react';
import type { ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import {
  contactHost,
  inviteFriend,
  reportEvent,
  setRegistration,
  setReminder,
} from './actions';

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];
const sidebarTrigger = 'block min-h-11 text-sm font-medium text-[#a1a3a5] hover:text-neutral-800 md:min-h-0';
const textField = 'mt-2 block min-h-11 w-full rounded-lg border border-neutral-500 p-2 text-base font-normal';
const requestError = 'Unable to save changes. Please try again.';

export function ReminderDialog({ readiness }: { readiness: RegistrationReadiness }) {
  const [channel, showChannel] = useOptimistic(readiness.reminderChannel);

  async function saveReminder(form: FormData) {
    const selected = reminderChannels.find((option) => option === form.get('channel'));
    if (!selected) {
      return { error: 'Choose a reminder channel.' };
    }

    showChannel(selected);
    return setReminder(selected);
  }

  return (
    <EventActionDialog
      trigger={
        <DialogTrigger className="flex w-full items-center justify-between text-left text-[#a1a3a5] hover:text-neutral-800">
          <span className="grid gap-1">
            <span className="font-bold">{readiness.title}</span>
            <span className="text-sm">
              {readiness.summary.replace(readiness.reminderChannel, channel)}
            </span>
          </span>
          <ChevronRight size={16} aria-hidden />
        </DialogTrigger>
      }
      title={readiness.title}
      submitLabel="Save"
      onSubmit={saveReminder}
    >
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Reminder</legend>
        {reminderChannels.map((option) => (
          <label key={option} className="flex min-h-11 items-center gap-3 rounded-lg border px-3">
            <input
              type="radio"
              name="channel"
              value={option}
              defaultChecked={option === readiness.reminderChannel}
            />
            {option}
          </label>
        ))}
      </fieldset>
    </EventActionDialog>
  );
}

export function InviteDialog() {
  return (
    <EventActionDialog
      trigger={
        <DialogTrigger className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-[#f0eff2] px-[11px] text-sm font-medium text-[#606365] hover:bg-neutral-200 md:h-[30px]">
          <Forward size={16} aria-hidden />
          Invite a Friend
        </DialogTrigger>
      }
      title="Invite a Friend"
      submitLabel="Send Invite"
      successMessage="Invite sent"
      onSubmit={(form) => inviteFriend(String(form.get('email')))}
    >
      <label className="block text-sm font-medium">
        Email
        <input className={textField} name="email" type="email" required />
      </label>
    </EventActionDialog>
  );
}

export function ContactHostDialog() {
  return (
    <EventActionDialog
      trigger={<DialogTrigger className={sidebarTrigger}>Contact the Host</DialogTrigger>}
      title="Contact the Host"
      submitLabel="Send Message"
      successMessage="Message sent"
      onSubmit={(form) => contactHost(String(form.get('message')))}
    >
      <label className="block text-sm font-medium">
        Message
        <textarea className={textField} name="message" rows={4} required />
      </label>
    </EventActionDialog>
  );
}

export function ReportDialog() {
  return (
    <EventActionDialog
      trigger={<DialogTrigger className={sidebarTrigger}>Report Event</DialogTrigger>}
      title="Report Event"
      submitLabel="Submit Report"
      successMessage="Report submitted"
      onSubmit={(form) => reportEvent(String(form.get('reason')))}
    >
      <label className="block text-sm font-medium">
        Reason
        <textarea className={textField} name="reason" rows={4} required />
      </label>
    </EventActionDialog>
  );
}

export function CancelRegistrationDialog() {
  return (
    <EventActionDialog
      trigger={
        <DialogTrigger className="min-h-11 tracking-[-0.013em] text-[#69717a] underline decoration-[#e7e6e9] underline-offset-4 hover:text-neutral-900 md:min-h-0">
          canceling your registration
        </DialogTrigger>
      }
      title="Cancel registration?"
      submitLabel="Cancel Registration"
      onSubmit={() => setRegistration('cancelled')}
    >
      <DialogDescription>Your ticket will no longer be valid.</DialogDescription>
    </EventActionDialog>
  );
}

export function RegisterAgainButton() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function restoreRegistration() {
    startTransition(async () => {
      try {
        const result = await setRegistration('going');
        setError(result.error);
      } catch {
        setError(requestError);
      }
    });
  }

  return (
    <>
      <Button size="lg" disabled={isPending} onClick={restoreRegistration}>
        Register Again
      </Button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

interface EventActionDialogProps {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
  submitLabel: string;
  successMessage?: string;
  onSubmit: (form: FormData) => Promise<{ error: string | null }>;
}

function EventActionDialog({
  trigger,
  title,
  children,
  submitLabel,
  successMessage,
  onSubmit,
}: EventActionDialogProps) {
  const [isOpen, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (showSuccess) {
      const timer = setTimeout(() => setShowSuccess(false), 3500);
      return () => clearTimeout(timer);
    }
  }, [showSuccess]);

  function submitForm(form: FormData) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await onSubmit(form);
        if (result.error) {
          setError(result.error);
          return;
        }

        setOpen(false);
        setShowSuccess(Boolean(successMessage));
      } catch {
        setError(requestError);
      }
    });
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!isPending) {
          setError(null);
          setShowSuccess(false);
          setOpen(open);
        }
      }}
    >
      {trigger}
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle>{title}</DialogTitle>
        <form
          noValidate
          className="mt-4 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            submitForm(new FormData(event.currentTarget));
          }}
        >
          <fieldset disabled={isPending}>{children}</fieldset>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose
              className={buttonVariants({ variant: 'secondary', size: 'lg' })}
              disabled={isPending}
            >
              Close
            </DialogClose>
            <Button type="submit" size="lg" disabled={isPending}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>

      {showSuccess && (
        <p role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg">
          {successMessage}
        </p>
      )}
    </Dialog>
  );
}
