'use client';

import { ChevronRight, ListChecks } from 'lucide-react';
import { useOptimistic, useState, useTransition, type FormEvent } from 'react';
import { DialogClose } from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { updateEvent } from './actions';
import { Modal } from './modal';

const channels = ['Email', 'SMS', 'None'] as const;

export function ReminderDialog({ readiness }: { readiness: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'> }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [choice, setChoice] = useState<ReminderChannel>(readiness.reminderChannel);
  const [optimistic, setOptimistic] = useOptimistic(readiness.reminderChannel);
  const summary = optimistic === readiness.reminderChannel
    ? readiness.summary
    : readiness.summary.replace(readiness.reminderChannel, optimistic);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    startTransition(async () => {
      setOptimistic(choice);
      const result = await updateEvent({ kind: 'reminder', channel: choice });
      if (result.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Modal
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setChoice(optimistic);
          setError('');
        }
        setOpen(nextOpen);
      }}
      title={readiness.title}
      trigger={
        <button className="readiness-row" type="button">
          <span className="readiness-icon"><ListChecks size={20} aria-hidden="true" /></span>
          <span className="readiness-copy">
            <strong>{readiness.title}</strong>
            <span aria-live="polite">{summary}</span>
          </span>
          <ChevronRight className="readiness-chevron" size={18} aria-hidden="true" />
        </button>
      }
    >
      <form className="modal-form" onSubmit={save}>
        <fieldset>
          <legend>Reminder channel</legend>
          {channels.map((channel) => (
            <label className="reminder-option" key={channel}>
              <input type="radio" name="reminderChannel" value={channel} checked={choice === channel} onChange={() => setChoice(channel)} disabled={pending} />
              <span>{channel}</span>
            </label>
          ))}
        </fieldset>
        {error && <p className="action-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <DialogClose className="event-button" disabled={pending}>Close</DialogClose>
          <button className="event-button primary-button" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
