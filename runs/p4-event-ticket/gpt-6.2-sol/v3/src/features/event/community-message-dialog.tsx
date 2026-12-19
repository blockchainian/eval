'use client';

import { useActionState, useId, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { mutateEvent } from './actions';

const copy = {
  contact: {
    title: 'Contact the Host',
    description: 'Send the event hosts a message about the meetup.',
    field: 'Message',
    submit: 'Send Message',
    success: 'Your message was sent to the hosts.',
  },
  report: {
    title: 'Report Event',
    description: 'Tell us why you are reporting this event.',
    field: 'Reason',
    submit: 'Submit Report',
    success: 'Your report was submitted.',
  },
};

type MessageProps = { slug: string; type: keyof typeof copy };
type MessageState = Awaited<ReturnType<typeof mutateEvent>> | null;

export function CommunityMessageDialog({ slug, type }: MessageProps) {
  const labels = copy[type];

  return (
    <Dialog>
      <DialogTrigger className={buttonVariants({ variant: 'ghost', className: 'min-h-11 px-2 text-xs' })}>
        {labels.title}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogTitle>{labels.title}</DialogTitle>
        <DialogDescription className="mt-1">{labels.description}</DialogDescription>
        <CommunityMessageForm slug={slug} type={type} />
      </DialogContent>
    </Dialog>
  );
}

function CommunityMessageForm({ slug, type }: MessageProps) {
  const labels = copy[type];
  const fieldId = useId();
  const [entry, setEntry] = useState('');
  const [state, submit, pending] = useActionState(async (_previous: MessageState, data: FormData): Promise<MessageState> => {
    const entry = String(data.get('entry') ?? '');
    try {
      if (type === 'contact') {
        return await mutateEvent({ type, slug, message: entry });
      }
      return await mutateEvent({ type, slug, reason: entry });
    } catch {
      return { ok: false, error: 'Could not submit. Please try again.' };
    }
  }, null);

  if (state?.ok) {
    return (
      <div className="mt-4 grid gap-4">
        <p role="status" className="text-sm text-neutral-700">{labels.success}</p>
        <DialogClose className={buttonVariants({ size: 'lg', className: 'justify-self-end' })}>
          Done
        </DialogClose>
      </div>
    );
  }

  return (
    <form action={submit} className="mt-4 grid gap-2">
      <label htmlFor={fieldId} className="text-sm font-medium">{labels.field}</label>
      <textarea
        id={fieldId}
        name="entry"
        required
        rows={4}
        value={entry}
        onChange={(event) => setEntry(event.target.value)}
        className="w-full rounded-lg border border-neutral-400 bg-white p-2.5 text-base"
      />
      {state && <p role="alert" className="text-sm text-red-800">{state.error}</p>}
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <DialogClose className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Cancel</DialogClose>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Submitting…' : labels.submit}
        </Button>
      </div>
    </form>
  );
}
