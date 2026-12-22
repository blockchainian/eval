'use client';

import { ChevronRight } from 'lucide-react';
import { useOptimistic } from 'react';
import { EventFormDialog } from '@/features/event/event-form-dialog';
import { setReminder } from '@/features/event/mutations';
import type { RegistrationReadiness, ReminderChannel } from '@/types/event';

const reminderChannels: ReminderChannel[] = ['Email', 'SMS', 'None'];

function isReminderChannel(channel: unknown): channel is ReminderChannel {
  return reminderChannels.some((option) => option === channel);
}

export function ReminderDialog({ slug, title, summary, reminderChannel }: Omit<RegistrationReadiness, 'profileComplete'> & { slug: string }) {
  const [optimisticChannel, showChannel] = useOptimistic(reminderChannel);
  const optimisticSummary = optimisticChannel === reminderChannel
    ? summary
    : summary.replace(new RegExp(`\\b${reminderChannel}$`), optimisticChannel);

  function submitReminder(form: FormData) {
    const channel = form.get('channel');
    if (isReminderChannel(channel)) {
      showChannel(channel);
    }

    return setReminder(slug, channel);
  }

  return (
    <EventFormDialog
      title={title}
      trigger={
        <>
          <span className="grid gap-1">
            <strong className="font-semibold">{title}</strong>
            <span className="text-sm">{optimisticSummary}</span>
          </span>
          <ChevronRight size={16} aria-hidden />
        </>
      }
      triggerClassName="flex min-h-11 w-full items-center justify-between gap-2 text-left text-[var(--text-secondary)]"
      submitLabel="Save Reminder"
      submit={submitReminder}
    >
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Reminder channel</legend>
        <div className="grid gap-2">
          {reminderChannels.map((channel) => (
            <label key={channel} className="flex min-h-11 items-center gap-2 rounded-lg bg-neutral-100 px-3">
              <input type="radio" name="channel" value={channel} defaultChecked={channel === reminderChannel} />
              {channel}
            </label>
          ))}
        </div>
      </fieldset>
    </EventFormDialog>
  );
}
