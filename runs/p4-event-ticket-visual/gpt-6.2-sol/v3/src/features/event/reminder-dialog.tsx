'use client';

import { ChevronRight } from 'lucide-react';
import { useId, useOptimistic, useState, useTransition } from 'react';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { saveReminder } from '@/features/event/actions';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderDialog({ title, summary, reminderChannel }: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'>) {
  const [current, setCurrent] = useOptimistic(reminderChannel);
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState(reminderChannel);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const id = useId();

  function save() {
    setMessage(undefined);
    startTransition(async () => {
      setCurrent(selected);
      const result = await saveReminder(selected);
      setMessage({ ok: result.ok, text: result.ok ? 'Reminder preference saved.' : result.error });
    });
  }

  return (
    <Dialog onOpenChange={(open) => {
      if (open) {
        setSelected(current);
        setMessage(undefined);
      }
    }}>
      <DialogTrigger className="readiness">
        <span><strong>{title}</strong><span>{summary.replace(`Reminder: ${reminderChannel}`, `Reminder: ${current}`)}</span></span>
        <ChevronRight size={16} />
      </DialogTrigger>
      <DialogContent className="action-dialog">
        <DialogTitle>Reminder Channel</DialogTitle>
        <form className="dialog-form" action={save}>
          <label htmlFor={id}>Reminder channel</label>
          <select id={id} value={selected} onChange={(event) => {
            const channel = channels.find((value) => value === event.target.value);
            if (channel) {
              setSelected(channel);
            }
          }}>
            {channels.map((channel) => <option key={channel}>{channel}</option>)}
          </select>
          {message && <p className={message.ok ? undefined : 'form-error'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
          <div className="dialog-buttons">
            <DialogClose className="dialog-button">Close</DialogClose>
            <button className="dialog-button primary-button" type="submit" disabled={pending}>Save</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
