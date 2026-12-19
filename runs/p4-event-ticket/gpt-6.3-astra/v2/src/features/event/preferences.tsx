'use client';

import { useOptimistic, useState, useTransition } from 'react';
import { CalendarCheck, CalendarPlus, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import type { RegistrationReadiness } from '@/types/event';
import { Popup } from './popup';
import { updateEvent } from './actions';

export function Subscribe({ subscribed }: { subscribed: boolean }) {
  const [active, setActive] = useOptimistic(subscribed);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const label = active ? 'Subscribed' : 'Subscribe';

  return (
    <div className="relative">
      <button
        aria-label={label}
        title={label}
        aria-pressed={active}
        disabled={pending}
        className="control icon rounded-full!"
        onClick={() =>
          start(async () => {
            setActive(!active);
            setError((await updateEvent({ kind: 'subscribe', value: !active })).error);
          })
        }
      >
        {active ? <CalendarCheck size={18} /> : <CalendarPlus size={18} />}
      </button>
      {error && (
        <p className="absolute right-0 w-48 bg-white p-2" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const channels = ['Email', 'SMS', 'None'] as const;

export function Reminder({ readiness }: { readiness: RegistrationReadiness }) {
  const [channel, setChannel] = useOptimistic(readiness.reminderChannel);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="readiness" disabled={pending}>
        <span>
          <strong className="block">{readiness.title}</strong>
          <span className="secondary text-sm">
            {readiness.summary.replace(readiness.reminderChannel, channel)}
          </span>
        </span>
        <ChevronRight size={20} />
      </DialogTrigger>
      <Popup title={readiness.title}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get('channel');
            const selected = channels.find((item) => item === value);
            if (!selected) {
              return;
            }

            start(async () => {
              setChannel(selected);
              const result = await updateEvent({ kind: 'reminder', value: selected });
              setError(result.error);
              if (!result.error) {
                setOpen(false);
              }
            });
          }}
        >
          <fieldset className="mb-4 grid gap-2">
            <legend>Reminder channel</legend>
            {channels.map((option) => (
              <label key={option} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="channel"
                  value={option}
                  defaultChecked={option === channel}
                />
                {option}
              </label>
            ))}
          </fieldset>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending}>
            Save
          </Button>
        </form>
      </Popup>
    </Dialog>
  );
}
