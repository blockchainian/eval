'use client';

import { CircleCheck, Share, X } from 'lucide-react';
import { useState, useTransition, type FormEvent } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { mutateEvent } from '@/features/event/actions';

const forms = {
  invite: {
    title: 'Invite a Friend',
    field: 'email',
    label: 'Email address',
    submit: 'Send Invitation',
    success: 'Invitation sent.',
  },
  contact: {
    title: 'Contact the Host',
    field: 'message',
    label: 'Message',
    submit: 'Send Message',
    success: 'Message sent to the host.',
  },
  report: {
    title: 'Report Event',
    field: 'reason',
    label: 'Reason for reporting',
    submit: 'Submit Report',
    success: 'Report submitted.',
  },
};

type MessageProps = { kind: keyof typeof forms };

const inputStyle =
  'mt-2 block min-h-11 w-full rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-base font-normal focus:border-neutral-700 focus:outline-neutral-700';
const buttonStyle =
  'min-h-11 w-full rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-neutral-700 active:bg-black disabled:opacity-60';

function MessageForm({ kind }: MessageProps) {
  const { field, label, submit, success } = forms[kind];
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get(field);
    setError(undefined);

    startTransition(async () => {
      try {
        const result = await mutateEvent({ type: kind, [field]: value });
        if (result.error) {
          setError(result.error);
          return;
        }

        setSent(true);
      } catch {
        setError('Unable to send. Please try again.');
      }
    });
  }

  if (sent) {
    return (
      <div className="mt-5 space-y-5">
        <DialogDescription role="status" className="flex items-center gap-2">
          <CircleCheck size={18} className="text-emerald-700" aria-hidden />
          {success}
        </DialogDescription>
        <DialogClose className={buttonStyle}>Done</DialogClose>
      </div>
    );
  }

  return (
    <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
      <label className="block text-sm font-medium">
        {label}
        {kind === 'invite' ? (
          <input className={inputStyle} type="email" name={field} required readOnly={pending} />
        ) : (
          <textarea className={inputStyle} rows={4} name={field} required readOnly={pending} />
        )}
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className={buttonStyle}>
        {pending ? 'Sending…' : submit}
      </button>
    </form>
  );
}

export function MessageDialog({ kind }: MessageProps) {
  const { title } = forms[kind];

  return (
    <Dialog>
      <DialogTrigger className={kind === 'invite' ? 'control invite' : 'utility'}>
        {kind === 'invite' && <Share size={16} aria-hidden />}
        {title}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <DialogTitle className="text-xl">{title}</DialogTitle>
          <DialogClose
            aria-label="Close"
            className="-m-2 grid size-11 place-items-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-100 active:bg-neutral-200"
          >
            <X size={19} aria-hidden />
          </DialogClose>
        </div>
        <MessageForm kind={kind} />
      </DialogContent>
    </Dialog>
  );
}
