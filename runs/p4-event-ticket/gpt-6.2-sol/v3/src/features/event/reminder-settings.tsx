'use client';

import { ChevronRight, ListChecks } from 'lucide-react';
import { useOptimistic, useState, useTransition, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';
import { mutateEvent } from './actions';
import { RegistrationDialog } from './registration-dialog';
import styles from './registration.module.css';

const channels: ReminderChannel[] = ['Email', 'SMS', 'None'];

export function ReminderSettings({
  slug,
  title,
  summary,
  reminderChannel,
}: Pick<RegistrationReadiness, 'title' | 'summary' | 'reminderChannel'> & { slug: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const [displayChannel, setDisplayChannel] = useOptimistic(reminderChannel);
  const displaySummary = summary.endsWith(reminderChannel)
    ? summary.slice(0, -reminderChannel.length) + displayChannel
    : summary;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('reminderChannel');
    const channel = channels.find((option) => option === value);
    if (!channel) {
      return;
    }

    setError('');
    startTransition(async () => {
      setDisplayChannel(channel);
      const result = await mutateEvent({ type: 'reminder', slug, reminderChannel: channel });
      if (result.ok) {
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (nextOpen) {
        setError('');
      }
    }}>
      <DialogTrigger className={styles.readiness}>
        <span className={styles.readinessIcon}><ListChecks size={18} aria-hidden="true" /></span>
        <span className={styles.readinessDetails}>
          <span>{title}</span>
          <span className={styles.readinessSummary} aria-live="polite">{displaySummary}</span>
        </span>
        <ChevronRight size={18} aria-hidden="true" className={styles.chevron} />
      </DialogTrigger>
      <RegistrationDialog title={title} description="Choose how to receive your event reminder.">
        <form onSubmit={save} className={styles.form}>
          <fieldset className={styles.options} disabled={pending}>
            <legend>Reminder channel</legend>
            {channels.map((channel) => (
              <label key={channel}>
                <input type="radio" name="reminderChannel" value={channel} defaultChecked={channel === reminderChannel} />
                {channel}
              </label>
            ))}
          </fieldset>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <Button type="submit" disabled={pending} className={styles.tap}>
            {pending ? 'Saving…' : 'Save Reminder'}
          </Button>
        </form>
      </RegistrationDialog>
    </Dialog>
  );
}
